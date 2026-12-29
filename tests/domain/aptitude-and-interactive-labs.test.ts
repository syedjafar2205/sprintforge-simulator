import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APTITUDE_SHORTCUT_TOPICS } from "../../src/domain/aptitude-shortcuts";
import { INTERVIEW_BANK_ALL } from "../../src/domain/interview-bank-60";
import {
  GIT_LINUX_PUZZLES,
  SYSTEM_DESIGN_COMPONENTS,
  createFriendDuelCode,
  evaluateGitLinuxCommand,
  resolveFriendDuelSession,
  simulateSystemArchitecture,
} from "../../src/domain/interactive-labs";

const ROOT = process.cwd();

describe("Batch B & C: Visual Aptitude Shortcuts, Git/Linux Lab, System Design Sim & 1v1 Duels", () => {
  it("provides 8 complete Visual Aptitude, Quant & Core CS shortcut playbooks", () => {
    expect(APTITUDE_SHORTCUT_TOPICS).toHaveLength(8);
    for (const t of APTITUDE_SHORTCUT_TOPICS) {
      expect(t.shortcutFormula.length).toBeGreaterThan(5);
      expect(t.visualSteps.length).toBe(3);
      expect(t.workedExample.fastSteps.length).toBeGreaterThanOrEqual(2);
      expect(t.quickCheck.options).toHaveLength(4);
      expect(t.quickCheck.correctIdx).toBeGreaterThanOrEqual(0);
      expect(t.quickCheck.correctIdx).toBeLessThanOrEqual(3);
    }
  });

  it("evaluates interactive Git & Linux shell puzzles deterministically at $0 cost", () => {
    expect(GIT_LINUX_PUZZLES).toHaveLength(4);

    const gitPuzzle = GIT_LINUX_PUZZLES[0]!;
    const s1 = evaluateGitLinuxCommand(gitPuzzle, "git checkout -b fix-checkout", []);
    expect(s1.matchedStepId).toBe("branch");
    expect(s1.isError).toBe(false);

    const s2 = evaluateGitLinuxCommand(gitPuzzle, "git add .", ["branch"]);
    expect(s2.matchedStepId).toBe("stage");

    const s3 = evaluateGitLinuxCommand(gitPuzzle, 'git commit -m "fix qty"', ["branch", "stage"]);
    expect(s3.matchedStepId).toBe("commit");

    const bad = evaluateGitLinuxCommand(gitPuzzle, "rm -rf /", []);
    expect(bad.isError).toBe(true);
    expect(bad.matchedStepId).toBeNull();

    const linuxPuzzle = GIT_LINUX_PUZZLES[2]!;
    const grepRes = evaluateGitLinuxCommand(linuxPuzzle, "grep ERROR server.log", ["ls"]);
    expect(grepRes.matchedStepId).toBe("grep");
    expect(grepRes.output).toContain("ERROR");
  });

  it("simulates System Design traffic bottlenecks and recovers cleanly when scaling nodes are toggled on", () => {
    expect(SYSTEM_DESIGN_COMPONENTS).toHaveLength(6);

    const overloaded = simulateSystemArchitecture(50000, []);
    expect(overloaded.status).toBe("overloaded");
    expect(overloaded.errorRatePct).toBeGreaterThan(0);
    expect(overloaded.recommendedNextNode).toBe("load_balancer");

    const scaled = simulateSystemArchitecture(50000, [
      "cdn",
      "load_balancer",
      "api_autoscale",
      "redis_cache",
      "read_replica",
      "message_queue",
    ]);
    expect(scaled.status).toBe("healthy");
    expect(scaled.errorRatePct).toBe(0);
    expect(scaled.cacheHitPct).toBe(78);
    expect(scaled.p95LatencyMs).toBeLessThan(overloaded.p95LatencyMs);
  });

  it("generates deterministic 1v1 Friend Coding Duel sessions so two students get identical 2-question sprints", () => {
    const code = createFriendDuelCode("python", 1797450000000);
    expect(code).toMatch(/^python-[A-Z0-9]+$/);

    const runA = resolveFriendDuelSession(code, INTERVIEW_BANK_ALL);
    const runB = resolveFriendDuelSession(code, INTERVIEW_BANK_ALL);

    expect(runA).not.toBeNull();
    expect(runA!.questions).toHaveLength(2);
    expect(runA!.durationSeconds).toBe(900);
    expect(runA!.questions[0]!.id).toBe(runB!.questions[0]!.id);
    expect(runA!.questions[1]!.id).toBe(runB!.questions[1]!.id);
    expect(runA!.questions[0]!.id).not.toBe(runA!.questions[1]!.id);
  });

  it("wires Batch B & C cleanly into Qualifier, Playground & Coding Arena without sidebar bloat", () => {
    const qualSrc = fs.readFileSync(
      path.join(ROOT, "src/components/qualifier/QualifierClient.tsx"),
      "utf8"
    );
    const pgSrc = fs.readFileSync(
      path.join(ROOT, "src/app/playground/page.tsx"),
      "utf8"
    );
    const arenaSrc = fs.readFileSync(
      path.join(ROOT, "src/components/challenges/CodingArena.tsx"),
      "utf8"
    );

    expect(qualSrc).toContain("Quick Math Tricks");
    expect(qualSrc).toContain("AptitudeShortcutsPanel");
    expect(pgSrc).toContain("Git & Linux Lab");
    expect(pgSrc).toContain("System Design Sim");
    expect(arenaSrc).toContain("1v1 Friend Duel");
    expect(arenaSrc).toContain("resolveFriendDuelSession");
  });
});
