import { describe, expect, it } from "vitest";
import {
  VOICE_TEACHER_LANGUAGES,
  buildVoiceTeacherSystemPrompt,
  clampVoiceOrbBottom,
  shouldShowVoiceTeacher,
  snapVoiceOrbToEdge,
  stripMarkdownForSpeech,
} from "../../src/domain/voice-teacher";

describe("Floating Voice Teacher domain rules", () => {
  it("shows on learning/building screens and hides strictly on interviews, exams, assessments & admin", () => {
    expect(shouldShowVoiceTeacher("/home")).toBe(true);
    expect(shouldShowVoiceTeacher("/learn")).toBe(true);
    expect(shouldShowVoiceTeacher("/playground")).toBe(true);
    expect(shouldShowVoiceTeacher("/workspace")).toBe(true);
    expect(shouldShowVoiceTeacher("/workspace?tab=roadmap")).toBe(true);
    expect(shouldShowVoiceTeacher("/flow")).toBe(true);
    expect(shouldShowVoiceTeacher("/challenges")).toBe(true);
    expect(shouldShowVoiceTeacher("/ai-academy")).toBe(true);
    expect(shouldShowVoiceTeacher("/ai-studio")).toBe(true);
    expect(shouldShowVoiceTeacher("/workflows")).toBe(true);
    expect(shouldShowVoiceTeacher("/portfolio/demo")).toBe(true);

    expect(shouldShowVoiceTeacher("/interviews")).toBe(false);
    expect(shouldShowVoiceTeacher("/interviews/123")).toBe(false);
    expect(shouldShowVoiceTeacher("/qualifier")).toBe(false);
    expect(shouldShowVoiceTeacher("/qualifier?mock=1")).toBe(false);
    expect(shouldShowVoiceTeacher("/mock-tests")).toBe(false);
    expect(shouldShowVoiceTeacher("/admin")).toBe(false);
    expect(shouldShowVoiceTeacher("/institute")).toBe(false);
    expect(shouldShowVoiceTeacher("/institution")).toBe(false);
    expect(shouldShowVoiceTeacher("/recruiter/VIT-2026")).toBe(false);
  });

  it("supports Telugu, Tenglish, Hindi, Hinglish, Tamil, Kannada, Malayalam, Bengali, Marathi & Auto", () => {
    const ids = VOICE_TEACHER_LANGUAGES.map((l) => l.id);
    for (const expected of [
      "auto",
      "en-IN",
      "te-IN",
      "tenglish",
      "hi-IN",
      "hinglish",
      "ta-IN",
      "kn-IN",
      "ml-IN",
      "bn-IN",
      "mr-IN",
    ]) {
      expect(ids).toContain(expected);
    }
  });

  it("builds a pure voice-only deep teaching prompt that strips untrusted tag breaks", () => {
    const prompt = buildVoiceTeacherSystemPrompt({
      languageId: "te-IN",
      pagePath: "/learn",
      pageTitle: "SQL JOINs <script>alert(1)</script>",
      pageContext: "INNER JOIN combines matching rows from two tables.",
      studentName: "Jafar",
    });
    expect(prompt).toContain("Loop Guru");
    expect(prompt).toContain("Telugu");
    expect(prompt).toContain("STRICT STUDY-ONLY SCOPE");
    expect(prompt).toContain("Communication skills");
    expect(prompt).toContain("Analytical skills");
    expect(prompt).toContain("EXAM & INTERVIEW MASTERY");
    expect(prompt).toContain("Part 1 (The Big Idea & Real-Life Story)");
    expect(prompt).toContain("Part 2 (Deep Step-by-Step Breakdown)");
    expect(prompt).toContain("NEVER output markdown");
    expect(prompt).not.toContain("<script>");
    expect(prompt).toContain("Jafar");
  });

  it("strips markdown & symbols so TTS reads natural spoken words", () => {
    const out = stripMarkdownForSpeech(
      "### Step 1\n- Use **hash map** for `x != y`\n```js\nconst a = 1;\n```\n1. Return `a === b` -> true"
    );
    expect(out).not.toContain("###");
    expect(out).not.toContain("**");
    expect(out).not.toContain("`");
    expect(out).not.toContain("!=");
    expect(out).toContain("not equal to");
    expect(out).toContain("strictly equals");
    expect(out).toContain("gives");
  });

  it("snaps orb cleanly to left/right edges above mobile bottom tab bar", () => {
    expect(clampVoiceOrbBottom(10, 360, 800)).toBeGreaterThanOrEqual(78);
    expect(snapVoiceOrbToEdge(80, 10, 360, 800)).toEqual({ side: "left", bottom: 78 });
    expect(snapVoiceOrbToEdge(320, 400, 360, 800)).toEqual({ side: "right", bottom: 400 });
    expect(snapVoiceOrbToEdge(900, 200, 1280, 800)).toEqual({ side: "right", bottom: 200 });
  });
});
