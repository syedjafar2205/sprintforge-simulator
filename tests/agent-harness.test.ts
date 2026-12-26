import { describe, expect, it } from "vitest";
import {
  buildHarnessSystemPrompt,
  HARNESS_INTERVIEW_PRESETS,
  HARNESS_STUDIO_PRESETS,
  selectActivePlugins,
  verifyHarnessOutput,
} from "../src/domain/agent-harness";
import {
  isValidPersonalAiProvider,
  PERSONAL_AI_PROVIDERS,
  PERSONAL_AI_RING_ORDER,
} from "../src/lib/personal-ai-key";

describe("RoleLoop unified agent harness & DeepSeek provider", () => {
  it("registers deepseek as a first-class BYOK provider in the Key Ring", () => {
    expect(isValidPersonalAiProvider("deepseek")).toBe(true);
    expect(PERSONAL_AI_RING_ORDER).toContain("deepseek");
    expect(PERSONAL_AI_PROVIDERS.deepseek.endpoint).toBe(
      "https://api.deepseek.com/chat/completions"
    );
    expect(PERSONAL_AI_PROVIDERS.deepseek.fastModels).toContain("deepseek-flash");
    expect(PERSONAL_AI_PROVIDERS.deepseek.architectModels).toContain("deepseek-v4-pro");
  });

  it("selects context-appropriate plugins and builds system prompt", () => {
    const studioPlugins = selectActivePlugins("ai_studio");
    expect(studioPlugins.map((p) => p.id)).toContain("clean_code");
    const prompt = buildHarnessSystemPrompt("ai_studio", studioPlugins);
    expect(prompt).toContain("[Clean Code]");

    const interviewPlugins = selectActivePlugins("interview", ["interview_coach", "edge_cases"]);
    expect(interviewPlugins.map((p) => p.id)).toEqual(["edge_cases", "interview_coach"]);
    expect(HARNESS_STUDIO_PRESETS.length).toBeGreaterThanOrEqual(3);
    expect(HARNESS_INTERVIEW_PRESETS.length).toBeGreaterThanOrEqual(3);
  });

  it("verifies generated output against activated plugins", () => {
    const plugins = selectActivePlugins("ai_studio", ["overview", "clean_code", "edge_cases"]);
    const checks = verifyHarnessOutput(
      `## Overview\nThis shows a clean validation pattern with clear error handling for edge cases and invalid input.\n\n\`\`\`ts\nexport function validate(x: string): boolean { return x.trim().length > 0; }\n\`\`\`\n\n## Edge Cases\nReject empty strings and enforce input validation.`,
      plugins
    );
    expect(checks.every((c) => c.passed)).toBe(true);
  });
});
