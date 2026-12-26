import { describe, expect, it } from "vitest";
import {
  DSH_INTERVIEW_PRESETS,
  DSH_STUDIO_PRESETS,
  summarizeDshSessionEvent,
} from "../src/domain/dsh-harness";

describe("dsh-harness helpers", () => {
  it("provides mission presets for studio and interview", () => {
    expect(DSH_STUDIO_PRESETS.length).toBeGreaterThanOrEqual(3);
    expect(DSH_INTERVIEW_PRESETS.length).toBeGreaterThanOrEqual(3);
  });

  it("extracts assistant text from session.event content blocks", () => {
    const res = summarizeDshSessionEvent({
      event: {
        type: "assistant/message",
        content: [
          { type: "text", text: "Overview: Clean architecture" },
          { type: "text", text: "Takeaways: Use Zod validation" },
        ],
      },
    });
    expect(res.entry?.kind).toBe("assistant");
    expect(res.assistantText).toContain("Overview: Clean architecture");
    expect(res.assistantText).toContain("Takeaways: Use Zod validation");
  });

  it("formats tool call events into readable timeline entries", () => {
    const res = summarizeDshSessionEvent({
      event: {
        type: "tool/call",
        toolName: "read_file",
        args: { path: "src/index.ts" },
      },
    });
    expect(res.entry?.kind).toBe("tool");
    expect(res.entry?.label).toBe("Called tool: read_file");
    expect(res.entry?.detail).toContain("src/index.ts");
  });

  it("handles turn end and error events safely", () => {
    const endRes = summarizeDshSessionEvent({ event: { type: "turn/end", reason: "stop" } });
    expect(endRes.entry?.kind).toBe("status");
    expect(endRes.entry?.label).toContain("stop");

    const errRes = summarizeDshSessionEvent({ event: { type: "runtime/error", message: "boom" } });
    expect(errRes.entry?.kind).toBe("error");
    expect(errRes.entry?.detail).toBe("boom");
  });
});
