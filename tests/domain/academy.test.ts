import { describe, expect, it } from "vitest";
import { ACADEMY_TRACKS } from "../../src/domain/academy";

describe("10-Phase Zero-to-Hero Academy Syllabus", () => {
  it("covers all 7 languages & tools with all 10 phases and 40 topics each (280 total)", () => {
    expect(ACADEMY_TRACKS).toHaveLength(7);
    let totalTopics = 0;
    for (const track of ACADEMY_TRACKS) {
      expect(track.phases).toHaveLength(10);
      for (const phase of track.phases) {
        expect(phase.topics).toHaveLength(4);
        totalTopics += phase.topics.length;
      }
    }
    expect(totalTopics).toBe(280);
  });
});
