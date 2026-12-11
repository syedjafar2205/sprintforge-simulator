import { describe, expect, it } from "vitest";
import {
  buildCodingArenaShareText,
  buildQualifierShareCardText,
  buildQualifierWhatsAppUrl,
  computeStudentStreakAndXp,
} from "../../src/domain/gamification";
import {
  loadVisualTrack,
  resolveLegacyTrackAndModule,
} from "../../src/domain/visual-syllabus/catalog";

describe("Zero-Cost Gamification (Streak, XP & Share Cards) & Core CS Track", () => {
  it("computes honest XP, practice streak days, and tier ranks from real completed work", () => {
    const zero = computeStudentStreakAndXp({
      shippedDaysCount: 0,
      codingSolvedCount: 0,
      examsPassedCount: 0,
      mocksQualifiedCount: 0,
      visualLessonsDone: 0,
      rolesCoveredCount: 1,
    });
    expect(zero.xp).toBe(0);
    expect(zero.streakDays).toBe(0);
    expect(zero.rankLabel).toBe("Starter Builder");

    const active = computeStudentStreakAndXp({
      shippedDaysCount: 3,
      codingSolvedCount: 6,
      examsPassedCount: 2,
      mocksQualifiedCount: 1,
      visualLessonsDone: 10,
      rolesCoveredCount: 3,
    });
    // 3*40 + 6*25 + 2*50 + 100 + 10*10 + 2*35 = 120+150+100+100+100+70 = 640
    expect(active.xp).toBe(640);
    expect(active.streakDays).toBeGreaterThanOrEqual(5);
    expect(active.rankLabel).toBe("Placement Ready");
  });

  it("formats Qualifier Mock & Coding Arena WhatsApp/Clipboard share cards cleanly", () => {
    const qText = buildQualifierShareCardText({
      mockNumber: 1,
      title: "All-Industry Foundation",
      score: 24,
      total: 30,
      qualified: true,
      aptitudeScore: 12,
      codingScore: 12,
    });
    expect(qText).toContain("QUALIFIED ✓");
    expect(qText).toContain("24/30");
    expect(buildQualifierWhatsAppUrl(qText)).toContain("https://wa.me/?text=");

    const cText = buildCodingArenaShareText({
      lang: "python",
      challengeTitle: "1. Two Sum Order Pair",
      solvedCount: 5,
    });
    expect(cText).toContain("(PYTHON)");
    expect(cText).toContain("5/360 Challenges");
  });

  it("loads the 16-lesson Visual Core CS track (OS, DBMS, CN, OOPs) and resolves deep links", async () => {
    const route = resolveLegacyTrackAndModule("dbms", "2");
    expect(route.trackId).toBe("core_cs");
    expect(route.moduleIdx).toBe(1);

    const track = await loadVisualTrack("core_cs");
    expect(track.modules).toHaveLength(4);
    const total = track.modules.reduce((acc, m) => acc + m.lessons.length, 0);
    expect(total).toBe(16);
  });
});
