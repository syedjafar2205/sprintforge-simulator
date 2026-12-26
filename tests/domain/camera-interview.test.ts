import { describe, expect, it } from "vitest";
import {
  buildPersonalizedOpeningQuestion,
  buildSafeLessonPath,
  extractSkillsAndProjectsFromText,
  pickCameraPrompt,
  SEEDED_CAMERA_PROMPTS,
} from "../../src/domain/camera-prompts";
import { VISUAL_TRACK_CATALOG } from "../../src/domain/visual-syllabus/catalog";
import { buildDeterministicRubricAndFixIts } from "../../src/lib/camera-interviewer-llm";

describe("Camera Proof & Talking Interviewer domain logic", () => {
  it("validates every seeded prompt maps to a real RoleLoop visual track", () => {
    const validIds = new Set(VISUAL_TRACK_CATALOG.map((t) => t.id));
    expect(SEEDED_CAMERA_PROMPTS.length).toBeGreaterThanOrEqual(30);

    const techCount = SEEDED_CAMERA_PROMPTS.filter((p) => p.mode === "tech_interview").length;
    const hrCount = SEEDED_CAMERA_PROMPTS.filter((p) => p.mode === "hr_interview").length;
    expect(techCount).toBeGreaterThanOrEqual(20);
    expect(hrCount).toBeGreaterThanOrEqual(10);

    for (const p of SEEDED_CAMERA_PROMPTS) {
      expect(validIds.has(p.linkedTrackId as never)).toBe(true);
      expect(p.expectedConcepts.length).toBeGreaterThanOrEqual(3);
      const path = buildSafeLessonPath(p.linkedTrackId, p.linkedLessonSlug);
      expect(path).toContain(`/learn?track=${p.linkedTrackId}`);
    }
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
