import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  FLOW_WALKTHROUGH_STEPS,
  LEARN_WALKTHROUGH_STEPS,
  LOBBY_WALKTHROUGH_STEPS,
  PLAYGROUND_WALKTHROUGH_STEPS,
  PORTFOLIO_WALKTHROUGH_STEPS,
  TOOLS_WALKTHROUGH_STEPS,
  WORKSPACE_WALKTHROUGH_STEPS,
} from "../../src/components/roleloop/LobbyWalkthrough";

describe("LobbyWalkthrough & All Page Walkthrough configurations", () => {
  it("defines sequential unique steps covering Lobby, Workspace, Learn, Playground, Flow, Tools, and Portfolio targets", () => {
    expect(LOBBY_WALKTHROUGH_STEPS.length).toBe(8);
    expect(WORKSPACE_WALKTHROUGH_STEPS.length).toBe(5);
    expect(LEARN_WALKTHROUGH_STEPS.length).toBe(4);
    expect(PLAYGROUND_WALKTHROUGH_STEPS.length).toBe(3);
    expect(FLOW_WALKTHROUGH_STEPS.length).toBe(2);
    expect(TOOLS_WALKTHROUGH_STEPS.length).toBe(2);
    expect(PORTFOLIO_WALKTHROUGH_STEPS.length).toBe(2);

    const sources = [
      "src/app/page.tsx",
      "src/components/roleloop/AppShell.tsx",
      "src/app/workspace/page.tsx",
      "src/components/learn/VisualStudioShell.tsx",
      "src/app/playground/page.tsx",
      "src/app/flow/page.tsx",
      "src/app/tools/page.tsx",
      "src/components/portfolio/PortfolioActions.tsx",
      "src/app/portfolio/[username]/page.tsx",
    ]
      .map((rel) => readFileSync(path.join(process.cwd(), rel), "utf8"))
      .join("\n");

    for (const group of [
      LOBBY_WALKTHROUGH_STEPS,
      WORKSPACE_WALKTHROUGH_STEPS,
      LEARN_WALKTHROUGH_STEPS,
      PLAYGROUND_WALKTHROUGH_STEPS,
      FLOW_WALKTHROUGH_STEPS,
      TOOLS_WALKTHROUGH_STEPS,
      PORTFOLIO_WALKTHROUGH_STEPS,
    ]) {
      const ids = new Set(group.map((s) => s.id));
      expect(ids.size).toBe(group.length);
      for (const step of group) {
        expect(step.title.trim().length).toBeGreaterThan(5);
        expect(step.description.trim().length).toBeGreaterThan(20);
        const match = step.targetSelector.match(/data-tour="([^"]+)"/);
        expect(match).not.toBeNull();
        expect(sources).toContain(`data-tour="${match![1]}"`);
      }
    }
  });
});
