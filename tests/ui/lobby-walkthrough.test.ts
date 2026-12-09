import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  LOBBY_WALKTHROUGH_STEPS,
  WORKSPACE_WALKTHROUGH_STEPS,
} from "../../src/components/roleloop/LobbyWalkthrough";

describe("LobbyWalkthrough & WorkspaceWalkthrough configuration", () => {
  it("defines sequential unique steps covering all Lobby, Workspace, and Sidebar targets", () => {
    expect(LOBBY_WALKTHROUGH_STEPS.length).toBe(8);
    expect(WORKSPACE_WALKTHROUGH_STEPS.length).toBe(3);

    const lobbySource = readFileSync(
      path.join(process.cwd(), "src/app/page.tsx"),
      "utf8"
    );
    const shellSource = readFileSync(
      path.join(process.cwd(), "src/components/roleloop/AppShell.tsx"),
      "utf8"
    );
    const workspaceSource = readFileSync(
      path.join(process.cwd(), "src/app/workspace/page.tsx"),
      "utf8"
    );
    const combinedSource = `${lobbySource}\n${shellSource}\n${workspaceSource}`;

    for (const group of [LOBBY_WALKTHROUGH_STEPS, WORKSPACE_WALKTHROUGH_STEPS]) {
      const ids = new Set(group.map((s) => s.id));
      expect(ids.size).toBe(group.length);
      for (const step of group) {
        expect(step.title.trim().length).toBeGreaterThan(5);
        expect(step.description.trim().length).toBeGreaterThan(20);
        const match = step.targetSelector.match(/data-tour="([^"]+)"/);
        expect(match).not.toBeNull();
        expect(combinedSource).toContain(`data-tour="${match![1]}"`);
      }
    }
  });
});
