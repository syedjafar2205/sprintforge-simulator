import { NextResponse } from "next/server";
import {
  buildSelfIntroOpeningQuestion,
  extractSkillsAndProjectsFromText,
  pickCameraPrompt,
} from "../../../../domain/camera-prompts";
import {
  CAMERA_LIMITS,
  CameraPromptRequestSchema,
  HR_FOCUS_TOPICS,
  INTERVIEW_PERSONAS,
  TECH_FOCUS_TOPICS,
  type ResumeContext,
} from "../../../../domain/camera-types";
import { getUserPlanStatus } from "../../../../domain/plans";
import { enforceStudentPlanAccess } from "../../../../lib/plan-guard";
import { parseBoundedJson, readVerifiedSessionFromRequest, sanitizeText } from "../../../../domain/security";
import { buildSessionBlueprint } from "../../../../lib/camera-interviewer-llm";
import { extractPdfResumeText } from "../../../../lib/pdf-text";
import { isR2Configured } from "../../../../lib/r2-storage";
import {
  isDeepgramConfigured,
} from "../../../../lib/speech-providers";
import { checkDistributedRateLimit } from "../../../../repositories/auth-state";
import {
  createCameraNonce,
  getCameraQuotaInfo,
  getCameraTierForUser,
  listUserVideoSubmissions,
  upsertInterviewTurn,
} from "../../../../repositories/camera-store";
import {
  ensurePostgresSeededOnce,
  getPortfolioByUsername,
  getStudentInterviewActivitySummary,
  hydrateStudentWorkspaceFromPostgres,
  listUsers,
} from "../../../../repositories/store";

export async function POST(request: Request) {
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const allowed = await checkDistributedRateLimit(`cam-prompt:${session.id}`, 30, 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many interview starts. Please wait a minute." },
      { status: 429 }
    );
  }

  let user = listUsers().find((u) => u.id === session.id);
  if (!user) {
    const ok = await hydrateStudentWorkspaceFromPostgres(session.id);
    if (!ok) await ensurePostgresSeededOnce();
    user = listUsers().find((u) => u.id === session.id);
  }
  if (!user) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }
  const proGate = enforceStudentPlanAccess(session, "pro_interview");
  if (proGate) return proGate;

  const plan = getUserPlanStatus(user);
  const tier = getCameraTierForUser({
    hasProAccess: plan.hasProAccess,
    hasInstitutionLicense: plan.hasProAccess && plan.badgeLabel === "Campus License",
  });
  const quota = await getCameraQuotaInfo(session.id, tier);

  // Support both JSON and multipart/form-data (optional PDF resume upload)
  let rawBody: Record<string, unknown> = {};
  let uploadedResumeText = "";
  const contentType = request.headers.get("content-type") ?? "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const contentLen = Number(request.headers.get("content-length") ?? "0");
      if (Number.isFinite(contentLen) && contentLen > 6 * 1024 * 1024) {
        return NextResponse.json({ error: "Request payload too large (max 6 MB)." }, { status: 413 });
      }
      const form = await request.formData();
      const rawFocus = form.get("focusTopics");
      let parsedFocus: string[] | undefined;
      if (rawFocus) {
        try {
          const arr = JSON.parse(String(rawFocus));
          if (Array.isArray(arr)) parsedFocus = arr.map((x) => String(x)).filter(Boolean);
        } catch {
          parsedFocus = String(rawFocus)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        }
      }
      const rawQCount = form.get("questionCount");
      rawBody = {
        mode: String(form.get("mode") ?? "tech_interview"),
        confidenceLevel: String(form.get("confidenceLevel") ?? "audio_only"),
        domain: form.get("domain") ? String(form.get("domain")) : undefined,
        focusTopics: parsedFocus,
        difficulty: form.get("difficulty") ? String(form.get("difficulty")) : undefined,
        companyBar: form.get("companyBar") ? String(form.get("companyBar")) : undefined,
        targetRole: form.get("targetRole") ? String(form.get("targetRole")) : undefined,
        questionCount: rawQCount ? Number(rawQCount) : undefined,
        projectRef: form.get("projectRef") ? String(form.get("projectRef")) : undefined,
        resumeText: form.get("resumeText") ? String(form.get("resumeText")) : undefined,
        retryPromptText: form.get("retryPromptText") ? String(form.get("retryPromptText")) : undefined,
        retryTrackId: form.get("retryTrackId") ? String(form.get("retryTrackId")) : undefined,
        retryLessonSlug: form.get("retryLessonSlug") ? String(form.get("retryLessonSlug")) : undefined,
      };
      const file = form.get("resumeFile");
      if (file instanceof File && file.size > 0) {
        if (file.size > 4 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Resume file must be 4 MB or smaller." },
            { status: 400 }
          );
        }
        const lowerName = file.name.toLowerCase();
        if (file.type === "application/pdf" || lowerName.endsWith(".pdf")) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          uploadedResumeText = await extractPdfResumeText(bytes);
        } else if (
          file.type.startsWith("text/") ||
          lowerName.endsWith(".txt") ||
          lowerName.endsWith(".md")
        ) {
          uploadedResumeText = (await file.text()).slice(0, 12_000);
        } else {
          return NextResponse.json(
            { error: "Upload a PDF, .txt, or .md resume file." },
            { status: 400 }
          );
        }
      }
    } else {
      const bounded = await parseBoundedJson<Record<string, unknown>>(request, 65_536);
      if (!bounded.ok) {
        return NextResponse.json({ error: bounded.error }, { status: bounded.status });
      }
      rawBody = bounded.data;
    }
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const parsed = CameraPromptRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid interview setup options" },
      { status: 400 }
    );
  }
  const input = parsed.data;

  // Enforce monthly ranked camera interview quota for Free users
  if (input.confidenceLevel === "camera_verified" && quota.remaining <= 0) {
    return NextResponse.json(
      {
        error: `Free tier limit reached (${quota.monthlyLimit} verified camera interviews/month). Try Audio-Only Practice or upgrade to RoleLoop Pro.`,
        code: "CAMERA_QUOTA_REACHED",
        quota,
      },
      { status: 429 }
    );
  }

  const personaId = input.mode === "hr_interview" ? "meera" : "arjun";
  const persona = INTERVIEW_PERSONAS[personaId];

  // Pull personalized context from RoleLoop Portfolio + optional uploaded resume
  const portfolio = user.githubUsername ? getPortfolioByUsername(user.githubUsername) : null;
  const portfolioProjects = (portfolio?.dailyDeliverables ?? [])
    .slice(0, 4)
    .map((d) => `${d.title} (${d.roleName})`)
    .filter(Boolean);
  const combinedText = [
    uploadedResumeText,
    input.resumeText ?? "",
    portfolioProjects.join("\n"),
    user.department ?? "",
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 12_000);

  const extracted = extractSkillsAndProjectsFromText(combinedText);
  const allProjects = [
    ...extracted.projects,
    ...portfolioProjects.filter((p) => !extracted.projects.includes(p)),
  ].slice(0, 5);

  const hasResume = Boolean(uploadedResumeText.trim() || input.resumeText?.trim());
  const resumeContext: ResumeContext | null =
    extracted.skills.length > 0 || allProjects.length > 0
      ? {
          source: hasResume && portfolioProjects.length > 0
            ? "combined"
            : hasResume
              ? "resume_upload"
              : "portfolio",
          skills: extracted.skills,
          projects: allProjects,
          rawSummary: sanitizeText(combinedText, 600),
        }
      : null;

  const focusCatalog = input.mode === "hr_interview" ? HR_FOCUS_TOPICS : TECH_FOCUS_TOPICS;
  const validFocusIds = new Set(focusCatalog.map((f) => f.id));
  const selectedFocusTopics = (input.focusTopics ?? []).filter((f) => validFocusIds.has(f));
  const selectedFocusLabels = selectedFocusTopics
    .map((id) => focusCatalog.find((f) => f.id === id)?.label)
    .filter((x): x is string => Boolean(x));
  const difficulty = input.difficulty ?? "beginner";
  const companyBar = input.companyBar ?? "service";
  const targetRole = input.targetRole?.trim() ? sanitizeText(input.targetRole, 80) : undefined;
  const activityContext = getStudentInterviewActivitySummary(session.id);
  const maxTurns = input.retryPromptText
    ? 3
    : input.questionCount ?? CAMERA_LIMITS.MAX_TURNS;

  const basePrompt = pickCameraPrompt({
    mode: input.mode,
    domain: input.domain ?? (selectedFocusTopics[0] && input.mode === "tech_interview" ? selectedFocusTopics[0] : input.mode === "tech_interview" && !hasResume ? "java" : undefined),
    focusTopics: selectedFocusTopics,
    difficulty,
  });

  // Pull recent weak themes & previously asked questions so every session feels fresh yet targets real gaps
  const pastSubs = await listUserVideoSubmissions(session.id).catch(() => []);
  const sessionNumber = pastSubs.filter((s) => s.status !== "deleted").length + 1;
  const openingQuestion = input.retryPromptText
    ? sanitizeText(input.retryPromptText, 400)
    : buildSelfIntroOpeningQuestion({
        mode: input.mode,
        hasResume,
        skills: extracted.skills,
        projects: allProjects,
        targetRole,
        focusLabels: selectedFocusLabels,
        sessionNumber,
      });
  const weakThemeSet = new Set<string>();
  const pastQuestionList: string[] = [];
  for (const s of pastSubs.slice(0, 6)) {
    for (const fc of s.fixItCards ?? []) {
      if (fc.linkedLessonLabel) weakThemeSet.add(fc.linkedLessonLabel);
      if (fc.questionText && pastQuestionList.length < 18) {
        pastQuestionList.push(fc.questionText.slice(0, 140));
      }
    }
  }
  const weakThemes = Array.from(weakThemeSet).slice(0, 4);
  const sessionBlueprint = buildSessionBlueprint({
    mode: input.mode,
    maxTurns,
    focusTopics: selectedFocusLabels.length > 0 ? selectedFocusLabels : selectedFocusTopics,
    difficulty,
    targetRole,
    resumeContext,
    weakThemes,
  });

  const nonce = await createCameraNonce({
    userId: session.id,
    promptId: basePrompt.id,
    mode: input.mode,
    confidenceLevel: input.confidenceLevel,
    personaId,
    maxTurns,
    focusTopics: selectedFocusTopics,
    difficulty,
    companyBar,
    targetRole,
    sessionBlueprint,
    weakThemes,
    pastQuestions: pastQuestionList,
    activityContext,
    claims: [],
    resumeContext,
  });

  // Do NOT block session start waiting on remote TTS MP3 generation — start instantaneously
  // and speak immediately via browser Web Speech on Turn 1.
  await upsertInterviewTurn({
    submissionId: null,
    nonceId: nonce.id,
    turnNumber: 1,
    promptId: input.mode === "hr_interview" ? "hr-intro-01" : "self-intro",
    questionText: openingQuestion,
    answerText: "",
    evaluation: null,
    durationSec: 0,
    timestampSec: 0,
  });

  const tts = {
    audioUrl: null,
    audioDataUrl: null,
    provider: "browser_fallback" as const,
    cached: false,
  };

  return NextResponse.json({
    ok: true,
    nonceId: nonce.id,
    sessionNumber,
    expiresAt: nonce.expiresAt,
    maxTurns: nonce.maxTurns,
    focusTopics: selectedFocusTopics,
    difficulty,
    targetRole: targetRole ?? null,
    persona,
    prompt: {
      id: basePrompt.id,
      domain: basePrompt.domain,
      prepSeconds: CAMERA_LIMITS.PREP_SECONDS,
      maxSeconds: basePrompt.maxSeconds,
      linkedTrackId: input.retryTrackId || basePrompt.linkedTrackId,
      linkedLessonSlug: input.retryLessonSlug || basePrompt.linkedLessonSlug,
    },
    turnNumber: 1,
    questionText: openingQuestion,
    tts,
    resumeDetected: resumeContext
      ? {
          source: resumeContext.source,
          skillsCount: resumeContext.skills.length,
          projectsCount: resumeContext.projects.length,
          skills: resumeContext.skills.slice(0, 6),
        }
      : null,
    quota,
    capabilities: {
      deepgramConfigured: isDeepgramConfigured(),
      r2Configured: isR2Configured(),
    },
  });
}
