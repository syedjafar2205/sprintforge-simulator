import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  PLACEMENT_SKILL_TRACKS,
  buildCohortSkillHeatmap,
  buildHeatmapCsv,
  classifyHeatmapBand,
  type HeatmapStudentInput,
} from "../../src/domain/institute-heatmap";

describe("Feature 10: Cohort Skill-Gap Heatmap & CSV Export", () => {
  it("returns all 6 placement skill tracks with zero counts and no crashes when studentRows is empty", () => {
    const emptyHeatmap = buildCohortSkillHeatmap([]);

    expect(emptyHeatmap).toHaveLength(6);
    expect(emptyHeatmap.map((r) => r.trackLabel)).toEqual([
      "Backend APIs",
      "Frontend & UI",
      "SQL & Databases",
      "Automation & QA",
      "Cloud, DevOps & Sec",
      "AI & Agentic AI",
    ]);

    for (const row of emptyHeatmap) {
      expect(row.studentCount).toBe(0);
      expect(row.avgScorePct).toBe(0);
      expect(row.readyCount).toBe(0);
      expect(row.needsFocusCount).toBe(0);
      expect(row.band).toBe("gap");
    }

    const nullSafe = buildCohortSkillHeatmap(undefined);
    expect(nullSafe).toHaveLength(6);
  });

  it("enforces exact readiness band thresholds (>=75 strong, 50-74 developing, <50 gap)", () => {
    expect(classifyHeatmapBand(100)).toBe("strong");
    expect(classifyHeatmapBand(75)).toBe("strong");
    expect(classifyHeatmapBand(74)).toBe("developing");
    expect(classifyHeatmapBand(50)).toBe("developing");
    expect(classifyHeatmapBand(49)).toBe("gap");
    expect(classifyHeatmapBand(0)).toBe("gap");
  });

  it("maps mixed cohort roles, scores, and projects across all 6 skill tracks accurately", () => {
    const cohort: HeatmapStudentInput[] = [
      // Backend APIs: avg (85 + 75) / 2 = 80 -> strong
      {
        roleId: "backend",
        roleName: "Backend Developer",
        projectNumber: 12,
        rolesCovered: 12,
        completedTasksCount: 6,
        status: "active",
        readinessScorePct: 85,
      },
      {
        roleId: "backend",
        roleName: "Backend Developer",
        projectNumber: 8,
        rolesCovered: 8,
        completedTasksCount: 5,
        status: "active",
        readinessScorePct: 75,
      },
      // Frontend & UI: avg (68 + 46) / 2 = 57 -> developing
      {
        roleId: "frontend",
        roleName: "Frontend Developer",
        atsScorePct: 68,
        interviewScorePct: 68,
      },
      {
        roleId: "ui_ux",
        roleName: "UI/UX Designer",
        readinessScorePct: 46,
        status: "at_risk",
        missedCount: 3,
      },
      // SQL & Databases: derived from project/task/qualifier progress -> strong
      {
        roleId: "data_eng",
        roleName: "Database / Data Engineer",
        projectNumber: 15,
        rolesCovered: 14,
        completedTasksCount: 7,
        qualifierPassed: true,
        status: "specialized",
      },
      // Automation & QA: 35 -> gap
      {
        roleId: "auto_qa",
        roleName: "Automation Tester",
        readinessScorePct: 35,
        status: "at_risk",
        missedCount: 2,
      },
      // Cloud, DevOps & Sec: avg (55 + 65) / 2 = 60 -> developing
      {
        roleId: "devops",
        roleName: "DevOps / Release Engineer",
        readinessScorePct: 55,
      },
      {
        roleId: "security",
        roleName: "Security / AppSec Engineer",
        readinessScorePct: 65,
      },
      // AI & Agentic AI (via careerTrack + tech stack): 82 -> strong
      {
        roleId: "po",
        roleName: "Product Owner",
        careerTrack: "data_ai",
        preferredTechStack: "Python + LangChain AI Agents",
        readinessScorePct: 82,
      },
    ];

    const heatmap = buildCohortSkillHeatmap(cohort);
    expect(heatmap).toHaveLength(PLACEMENT_SKILL_TRACKS.length);

    const byId = Object.fromEntries(heatmap.map((h) => [h.trackId, h]));

    expect(byId.backend_apis).toMatchObject({
      trackLabel: "Backend APIs",
      studentCount: 3, // 2 backend + 1 po
      avgScorePct: 81, // (85 + 75 + 82) / 3 = 80.67 -> 81
      readyCount: 3,
      needsFocusCount: 0,
      band: "strong",
    });

    expect(byId.frontend_ui).toMatchObject({
      trackLabel: "Frontend & UI",
      studentCount: 2,
      avgScorePct: 57,
      readyCount: 0,
      needsFocusCount: 1,
      band: "developing",
    });

    expect(byId.sql_databases.studentCount).toBe(2); // data_eng + data_ai po
    expect(byId.sql_databases.band).toBe("strong");
    expect(byId.sql_databases.readyCount).toBe(2);

    expect(byId.automation_qa).toMatchObject({
      trackLabel: "Automation & QA",
      studentCount: 1,
      avgScorePct: 35,
      readyCount: 0,
      needsFocusCount: 1,
      band: "gap",
    });

    expect(byId.cloud_devops_sec).toMatchObject({
      trackLabel: "Cloud, DevOps & Sec",
      studentCount: 2,
      avgScorePct: 60,
      readyCount: 0,
      needsFocusCount: 0,
      band: "developing",
    });

    expect(byId.ai_agentic).toMatchObject({
      trackLabel: "AI & Agentic AI",
      studentCount: 1,
      avgScorePct: 82,
      readyCount: 1,
      needsFocusCount: 0,
      band: "strong",
    });
  });

  it("exports a formula-safe CSV with cohort name and all 6 skill tracks", () => {
    const heatmap = buildCohortSkillHeatmap([
      { roleId: "backend", readinessScorePct: 80 },
      { roleId: "frontend", readinessScorePct: 60 },
      { roleId: "auto_qa", readinessScorePct: 30, status: "at_risk" },
    ]);

    const csv = buildHeatmapCsv(heatmap, "=EvilCampus");
    const lines = csv.split("\n");

    expect(lines).toHaveLength(7); // 1 header + 6 skill tracks
    expect(lines[0]).toBe(
      "Cohort,Skill Track,Students,Avg Readiness %,Ready (>=75%),Needs Focus (<50%),Band"
    );
    expect(lines[1]).toContain("\"'=EvilCampus\"");
    expect(lines[1]).toContain('"Backend APIs"');
    expect(lines[1]).toContain('"80%"');
    expect(lines[1]).toContain('"Strong"');
    expect(lines[2]).toContain('"Frontend & UI"');
    expect(lines[2]).toContain('"Developing"');
    expect(lines[4]).toContain('"Automation & QA"');
    expect(lines[4]).toContain('"Focus Needed"');
  });
});

describe("Feature 8 & 10 UI Integration Checks", () => {
  it("verifies FresherInterviewHub implements free Web Speech API dictation, graceful fallback, and 90s Rapid-Fire timer", () => {
    const hubPath = path.resolve(
      __dirname,
      "../../src/components/interview/FresherInterviewHub.tsx"
    );
    const source = fs.readFileSync(hubPath, "utf8");

    expect(source).toContain("SpeechRecognition");
    expect(source).toContain("webkitSpeechRecognition");
    expect(source).toContain("Listening...");
    expect(source).toContain("interimTranscript");
    expect(source).toContain(
      "Voice input requires Chrome/Edge speech support — type or paste your answer below cleanly."
    );
    // Ensures dictation appends rather than overwriting typed text
    expect(source).toContain("setDraftAnswer((prev) =>");
    // Ensures both 90s Rapid-Fire and 2:00 timer presets exist
    expect(source).toContain("90s Rapid-Fire");
    expect(source).toContain("2:00");
    expect(source).toContain("selectTimerPreset(90)");
    expect(source).toContain("selectTimerPreset(120)");
  });

  it("verifies /institute page renders Cohort Skill-Gap Heatmap and Export Skill Heatmap CSV action", () => {
    const instPath = path.resolve(
      __dirname,
      "../../src/app/institute/page.tsx"
    );
    const source = fs.readFileSync(instPath, "utf8");

    expect(source).toContain("buildCohortSkillHeatmap");
    expect(source).toContain("buildHeatmapCsv");
    expect(source).toContain("Cohort Skill-Gap Heatmap");
    expect(source).toContain("Export Skill Heatmap CSV");
  });
});
