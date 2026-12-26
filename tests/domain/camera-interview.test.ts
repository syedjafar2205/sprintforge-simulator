import { describe, expect, it } from "vitest";
import {
  buildPersonalizedOpeningQuestion,
  buildSafeLessonPath,
  extractSkillsAndProjectsFromText,
  pickCameraPrompt,
  pickNextDistinctPrompt,
  SEEDED_CAMERA_PROMPTS,
} from "../../src/domain/camera-prompts";
import { VISUAL_TRACK_CATALOG } from "../../src/domain/visual-syllabus/catalog";
import { buildDeterministicRubricAndFixIts } from "../../src/lib/camera-interviewer-llm";

describe("Camera Proof & Talking Interviewer domain logic", () => {
  it("validates every seeded prompt maps to a real RoleLoop visual track and has an accurate model answer", () => {
    const validIds = new Set(VISUAL_TRACK_CATALOG.map((t) => t.id));
    expect(SEEDED_CAMERA_PROMPTS.length).toBeGreaterThanOrEqual(35);

    const techCount = SEEDED_CAMERA_PROMPTS.filter((p) => p.mode === "tech_interview").length;
    const hrCount = SEEDED_CAMERA_PROMPTS.filter((p) => p.mode === "hr_interview").length;
    expect(techCount).toBeGreaterThanOrEqual(25);
    expect(hrCount).toBeGreaterThanOrEqual(10);

    for (const p of SEEDED_CAMERA_PROMPTS) {
      expect(validIds.has(p.linkedTrackId as never)).toBe(true);
      expect(p.expectedConcepts.length).toBeGreaterThanOrEqual(3);
      expect(p.modelAnswer30s?.trim().length ?? 0).toBeGreaterThanOrEqual(40);
      expect(p.modelAnswer30s ?? "").not.toMatch(/Structure your 30-second answer around/i);
      const path = buildSafeLessonPath(p.linkedTrackId, p.linkedLessonSlug);
      expect(path).toContain(`/learn?track=${p.linkedTrackId}`);
    }
  });

  it("strictly prioritizes student focusTopics and difficulty without duplicates", () => {
    const first = pickNextDistinctPrompt({
      mode: "tech_interview",
      askedPromptIds: [],
      focusTopics: ["python"],
      difficulty: "beginner",
    });
    expect(first.domain).toBe("python");
    expect(first.difficulty).toBe("beginner");

    const second = pickNextDistinctPrompt({
      mode: "tech_interview",
      askedPromptIds: [first.id],
      focusTopics: ["python"],
      difficulty: "beginner",
    });
    expect(second.domain).toBe("python");
    expect(second.id).not.toBe(first.id);
  });

  it("never grades Turn 1 Self Intro against Java try/catch/finally even on older records without promptId", () => {
    const javaPrompt = SEEDED_CAMERA_PROMPTS.find((p) => p.id === "tech-java-exception-04")!;
    const { rubric, fixItCards } = buildDeterministicRubricAndFixIts({
      personaId: "arjun",
      prompt: javaPrompt,
      turns: [
        {
          id: "t1",
          submissionId: "s1",
          nonceId: "n1",
          turnNumber: 1,
          questionText: "Hi! Welcome to your technical round. First, please introduce yourself briefly.",
          answerText: "",
          evaluation: null,
          durationSec: 5,
          timestampSec: 0,
          createdAt: new Date().toISOString(),
        },
        {
          id: "t2",
          submissionId: "s1",
          nonceId: "n1",
          turnNumber: 2,
          questionText: "How do try, catch, and finally work in Java? Does the finally block run even if there is an error?",
          answerText: "Try holds risky code, catch handles the exception, and finally always runs for cleanup.",
          evaluation: null,
          durationSec: 20,
          timestampSec: 10,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    const introCard = fixItCards.find((c) => c.turnNumber === 1);
    expect(introCard).toBeDefined();
    expect(introCard!.whatWasMissing.toLowerCase()).toContain("self intro");
    expect(introCard!.whatWasMissing.toLowerCase()).not.toContain("try, catch");
    expect(rubric.strengths?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(rubric.missingAreas?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(rubric.improvementPlan?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  it("personalizes opening questions from resume/portfolio MongoDB & project text", () => {
    const extracted = extractSkillsAndProjectsFromText(
      "Skills: MongoDB, Spring Boot, Java, SQL\nProject: Built an e-commerce checkout app with MongoDB and Redis"
    );
    expect(extracted.skills).toContain("MongoDB");
    expect(extracted.skills).toContain("Spring Boot");
    expect(extracted.projects.length).toBeGreaterThanOrEqual(1);

    const base = pickCameraPrompt({ mode: "tech_interview", domain: "sql", randomFn: () => 0 });
    const q = buildPersonalizedOpeningQuestion({
      mode: "tech_interview",
      basePrompt: base,
      skills: extracted.skills,
      projects: extracted.projects,
    });
    expect(q.toLowerCase()).toContain("mongodb");
    expect(q.toLowerCase()).toContain("postgresql");
  });

  it("produces gentle Fix-It Cards with valid lesson links on blank/weak answers", () => {
    const prompt = pickCameraPrompt({ mode: "tech_interview", domain: "sql", randomFn: () => 0 });
    const { rubric, fixItCards } = buildDeterministicRubricAndFixIts({
      personaId: "arjun",
      prompt,
      turns: [
        {
          id: "t1",
          submissionId: "s1",
          nonceId: "n1",
          turnNumber: 1,
          questionText: prompt.promptText,
          answerText: "",
          evaluation: null,
          durationSec: 5,
          timestampSec: 0,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    expect(rubric.fairnessNote.toLowerCase()).toContain("never on indian accent");
    expect(fixItCards.length).toBe(1);
    expect(fixItCards[0].whatYouSaid).toContain("No spoken answer");
    expect(fixItCards[0].linkedLessonPath).toContain("/learn?track=");
    expect(fixItCards[0].modelAnswer30s.length).toBeGreaterThan(20);
  });
});
