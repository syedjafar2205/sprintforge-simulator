import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CHALLENGES_PER_PAGE,
  paginateQuestions,
} from "../../src/components/challenges/CodingArena";
import { resolvePostOAuthRedirectPath } from "../../src/domain/oauth";
import {
  createInitialGitSession,
  GIT_MERGE_SCENARIOS,
  runGitCommand,
} from "../../src/domain/git-sandbox";

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

describe("RoleLoop 5-Fix Suite Verification", () => {
  it("1. Removes Lobby feature completely for signed-in users and preserves landing page for signed-out visitors", () => {
    expect(fs.existsSync(path.join(ROOT, "src/components/lobby/LobbyImpactShowcase.tsx"))).toBe(
      false
    );

    const homePage = readSrc("src/app/page.tsx");
    expect(homePage).toContain("LaunchExperience");
    expect(homePage).toContain("resolvePostOAuthRedirectPath");
    expect(homePage).not.toContain("LobbyImpactShowcase");
    expect(homePage).not.toContain("lobbyView");

    const appShell = readSrc("src/components/roleloop/AppShell.tsx");
    expect(appShell).not.toContain('label: "Lobby"');

    const redirectPath = resolvePostOAuthRedirectPath({
      id: "u_test_1",
      name: "Test Student",
      email: "test@example.com",
      userType: "student",
      githubUsername: "test_student",
      college: "Test College",
      graduationYear: 2027,
      profileCompleted: true,
      planTier: "pro",
      planSelectionPending: false,
      projectSelected: true,
      roleSelected: true,
    });
    expect(redirectPath).toBe("/home");
  });

  it("2. Paginates Coding Arena strictly at 10 problems per page with boundary clamping", () => {
    expect(CHALLENGES_PER_PAGE).toBe(10);

    const empty = paginateQuestions([], 1);
    expect(empty.items).toEqual([]);
    expect(empty.totalPages).toBe(1);
    expect(empty.startIndex).toBe(0);
    expect(empty.endIndex).toBe(0);

    const twentyFive = Array.from({ length: 25 }, (_, i) => i + 1);
    const page1 = paginateQuestions(twentyFive, 1);
    expect(page1.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(page1.totalPages).toBe(3);
    expect(page1.startIndex).toBe(1);
    expect(page1.endIndex).toBe(10);

    const page3 = paginateQuestions(twentyFive, 3);
    expect(page3.items).toEqual([21, 22, 23, 24, 25]);
    expect(page3.startIndex).toBe(21);
    expect(page3.endIndex).toBe(25);

    const clampedHigh = paginateQuestions(twentyFive, 99);
    expect(clampedHigh.currentPage).toBe(3);
    const clampedLow = paginateQuestions(twentyFive, 0);
    expect(clampedLow.currentPage).toBe(1);

    const arenaSrc = readSrc("src/components/challenges/CodingArena.tsx");
    expect(arenaSrc).toContain('aria-label="Coding problems pagination"');
  });

  it("3. Simplifies My Role Workspace to Left Input Box + Right Simple Task & Task Explanation", () => {
    const wsSrc = readSrc("src/app/workspace/page.tsx");
    expect(wsSrc).toContain("Simple Task");
    expect(wsSrc).toContain("Task Explanation");
    expect(wsSrc).toContain('data-tour="ws-editor"');
    expect(wsSrc).toContain('data-tour="ws-brief"');
    expect(wsSrc).not.toContain("SquadPulseBar");
    expect(wsSrc).not.toContain("Explore Other Roles");
    expect(wsSrc).not.toContain("AiLiveLabWorkbench");
    expect(wsSrc).not.toContain("Ask Senior Teammate");
  });

  it("4. Simplifies My Team to top view switcher buttons and interactive 14-role squad seats without duplicate dropdowns", () => {
    const flowSrc = readSrc("src/app/flow/page.tsx");
    expect(flowSrc).toContain("Plan");
    expect(flowSrc).toContain("Design");
    expect(flowSrc).toContain("Roles");
    expect(flowSrc).toContain("SDLC vs ADLC");
    expect(flowSrc).toContain("14-Role Team Squad");
    expect(flowSrc).not.toContain('aria-label="Change project"');
  });

  it("5. Keeps Company Tools out of Full Screen by default, removes third-party names, and wires Git rebase/cherry-pick", () => {
    const toolsSrc = readSrc("src/app/tools/page.tsx");
    expect(toolsSrc).toContain("const [isFullscreen, setIsFullscreen] = useState(false);");
    expect(toolsSrc).toContain("Exit Full Screen");

    const apiToolsSrc = readSrc("src/app/api/tools/state/route.ts");
    expect(apiToolsSrc).toContain('"PATCH"');
    expect(apiToolsSrc).toContain('"DELETE"');

    const dbSrc = readSrc("src/components/tools/DbStudioTool.tsx");
    expect(dbSrc).not.toContain("pgAdmin");

    const postmanSrc = readSrc("src/components/tools/PostmanTool.tsx");
    expect(postmanSrc).not.toContain("pm.test");

    const sc = GIT_MERGE_SCENARIOS[0];
    let session = createInitialGitSession(sc.id);
    session = runGitCommand(session, `git checkout -b ${sc.targetBranch}`).next;
    const rebaseRes = runGitCommand(session, "git rebase main");
    expect(rebaseRes.output).toContain("CONFLICT");
    const cherryRes = runGitCommand(rebaseRes.next, "git cherry-pick a1b2c3d");
    expect(cherryRes.output).toContain("cherry-pick: apply commit a1b2c3d");
  });
});
