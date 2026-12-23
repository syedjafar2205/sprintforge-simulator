import { describe, expect, it } from "vitest";
import { VISUAL_TRACK_CATALOG } from "../../src/domain/visual-syllabus/catalog";
import {
  buildYearPhases,
  doesProjectMatchRoadmap,
  formatStudyYearLabel,
  getActiveDailyFocus,
  getRecommendedRolesForProject,
  getRoadmapTrack,
  inferStudyProfile,
  ROADMAP_TRACKS,
} from "../../src/domain/year-roadmaps";

const VALID_TRACK_IDS = new Set(VISUAL_TRACK_CATALOG.map((t) => t.id));
const VALID_ROUTE_PREFIXES = [
  "/learn",
  "/challenges",
  "/playground",
  "/workspace",
  "/tools",
  "/qualifier",
  "/interviews",
  "/ai-academy",
  "/ai-studio",
  "/workflows",
];

describe("Year-wise & Career Goal Roadmaps integrity", () => {
  it("maps every roadmap track to real visual tracks and valid internal routes", () => {
    for (const rt of ROADMAP_TRACKS) {
      for (const tid of rt.trackOrder) {
        expect(VALID_TRACK_IDS.has(tid)).toBe(true);
      }
      for (const program of ["btech", "degree"] as const) {
        const years = program === "degree" ? ([1, 2, 3] as const) : ([1, 2, 3, 4] as const);
        for (const yr of years) {
          const profile = { studyProgram: program, studyYear: yr, roadmapTrackId: rt.id };
          const phases = buildYearPhases(profile);
          expect(phases.length).toBe(program === "degree" ? 3 : 4);
          for (const ph of phases) {
            for (const step of ph.steps) {
              expect(VALID_ROUTE_PREFIXES.some((p) => step.href.startsWith(p))).toBe(true);
              if (step.trackId) {
                expect(VALID_TRACK_IDS.has(step.trackId)).toBe(true);
              }
            }
          }
          const daily = getActiveDailyFocus(profile);
          expect(VALID_ROUTE_PREFIXES.some((p) => daily.learnHref.startsWith(p))).toBe(true);
          expect(VALID_ROUTE_PREFIXES.some((p) => daily.codeHref.startsWith(p))).toBe(true);
          expect(VALID_ROUTE_PREFIXES.some((p) => daily.checkHref.startsWith(p))).toBe(true);
        }
      }
    }
  });

  it("infers and clamps B.Tech (1-4) and Degree (1-3) years safely", () => {
    expect(formatStudyYearLabel("degree", 4)).toBe("Degree · Final Yr");
    expect(formatStudyYearLabel("btech", 4)).toBe("B.Tech · Final Yr");
    expect(formatStudyYearLabel("btech", 1)).toBe("B.Tech · 1st Yr");

    const deg = inferStudyProfile({ studyProgram: "degree", studyYear: 4, roadmapTrackId: "bad-id" });
    expect(deg.studyProgram).toBe("degree");
    expect(deg.studyYear).toBe(3);
    expect(deg.roadmapTrackId).toBe("fullstack_java");

    const inferredFromGrad = inferStudyProfile({ programType: "btech", graduationYear: 2027 }, 2026);
    expect(inferredFromGrad.studyYear).toBe(3);
  });

  it("matches projects accurately to each roadmap track", () => {
    const javaProj = { name: "Ledger API", domain: "FinTech", languages: ["java" as const], techStack: ["Spring Boot", "PostgreSQL"] };
    const pyAiProj = { name: "Campus RAG Bot", domain: "AI", languages: ["python" as const], techStack: ["FastAPI", "LLM"] };
    const cloudProj = { name: "K8s Auto-Scaler", domain: "Cloud", languages: ["cloud_devops" as const], techStack: ["Docker", "Terraform"] };

    expect(doesProjectMatchRoadmap(javaProj, "fullstack_java")).toBe(true);
    expect(doesProjectMatchRoadmap(pyAiProj, "python_ai")).toBe(true);
    expect(doesProjectMatchRoadmap(cloudProj, "cloud_devops")).toBe(true);
    expect(doesProjectMatchRoadmap(pyAiProj, "web_frontend")).toBe(false);
    expect(getRoadmapTrack("data_eng").playgroundLang).toBe("sql");
    expect(getRoadmapTrack("web_frontend").playgroundLang).toBe("js");
  });

  it("maps valid recommended team roles for each roadmap and boosts AI/security projects", () => {
    for (const track of ROADMAP_TRACKS) {
      expect(track.recommendedRoles).toContain(track.primaryRole);
      expect(track.recommendedStage).toBeGreaterThanOrEqual(1);
      expect(track.recommendedStage).toBeLessThanOrEqual(5);
    }
    const aiRec = getRecommendedRolesForProject("python_ai", "Campus RAG Bot AI");
    expect(aiRec.roles).toContain("backend");
    expect(aiRec.roles).toContain("designer");
    const cloudRec = getRecommendedRolesForProject("cloud_devops", "Payment Auth Zero Trust");
    expect(cloudRec.primaryRole).toBe("devops");
    expect(cloudRec.roles).toContain("security");
  });
});
