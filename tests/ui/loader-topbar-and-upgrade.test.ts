import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { resolveAppShellPlanState } from "../../src/components/roleloop/AppShell";
import {
  getPortfolioByUsername,
  resetStoreForTests,
} from "../../src/repositories/store";
import { StudentAuthCard } from "../../src/components/auth/StudentAuthCard";
import { SqlCanvasEngine } from "../../src/components/learn/engines/SqlCanvasEngine";
import { AlgoCanvasEngine } from "../../src/components/learn/engines/AlgoCanvasEngine";
import { SystemDesignCanvasEngine } from "../../src/components/learn/engines/SystemDesignCanvasEngine";
import { BeginnerExplainCard } from "../../src/components/learn/engines/BeginnerExplainCard";
import { getUserPlanStatus } from "../../src/domain/plans";
import { SQL_VISUAL_TRACK } from "../../src/domain/visual-syllabus/sql";
import { ALGO_VISUAL_TRACK } from "../../src/domain/visual-syllabus/algo";
import { SYSDESIGN_VISUAL_TRACK } from "../../src/domain/visual-syllabus/sysdesign";
import { PricingPlansSection } from "../../src/components/roleloop/PricingPlansSection";
import * as ScreenLoaderMod from "../../src/components/roleloop/ScreenLoader";
import type { User } from "../../src/domain/types";

function makeStudent(overrides: Partial<User> = {}): User {
  return {
    id: "u-test-ui",
    name: "Test Student",
    email: "student@example.edu",
    college: "Test College",
    githubUsername: "test_stu",
    userType: "student",
    graduationYear: 2026,
    planTier: "free_trial",
    planSelectionPending: false,
    freeTrialUsed: true,
    ...overrides,
  };
}

describe("Loader gating & Razorpay upgrade CTA rendering", () => {
  it("does not wipe ScreenLoader pending gates when navigating to Lobby (/) from another page", () => {
    const fn = (
      ScreenLoaderMod as unknown as {
        shouldResetPendingGatesOnRouteChange?: (args: {
          nextPathname: string;
          prevTrackedPath: string;
          nextRouteKey: string;
          prevTrackedRouteKey: string;
        }) => boolean;
      }
    ).shouldResetPendingGatesOnRouteChange;

    expect(typeof fn).toBe("function");
    expect(
      fn!({
        nextPathname: "/",
        prevTrackedPath: "/workspace",
        nextRouteKey: "/?",
        prevTrackedRouteKey: "/workspace?",
      })
    ).toBe(false);

    expect(
      fn!({
        nextPathname: "/",
        prevTrackedPath: "/",
        nextRouteKey: "/?login=required",
        prevTrackedRouteKey: "/?",
      })
    ).toBe(true);
  });

  it("keeps Razorpay Pro checkout CTA interactive for Demo accounts and Trial accounts, hiding it only when Pro is active", () => {
    const demoUser = makeStudent({
      id: "u-fe-1",
      isSandboxTester: true,
      isDemoAdvanceEnabled: true,
    });
    const trialUser = makeStudent({
      id: "u-trial-1",
      planTier: "free_trial",
      trialEndsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    });
    const proUser = makeStudent({
      id: "u-pro-1",
      planTier: "pro",
      proActivatedAt: new Date().toISOString(),
    });

    const demoHtml = renderToStaticMarkup(
      React.createElement(PricingPlansSection, {
        currentUser: demoUser,
        razorpayConfigured: true,
      })
    );
    const trialHtml = renderToStaticMarkup(
      React.createElement(PricingPlansSection, {
        currentUser: trialUser,
        razorpayConfigured: true,
      })
    );
    const proHtml = renderToStaticMarkup(
      React.createElement(PricingPlansSection, {
        currentUser: proUser,
        razorpayConfigured: true,
      })
    );

    expect(demoHtml).toContain("Pay ₹199/mo &amp; Unlock Pro");
    expect(trialHtml).toContain("Pay ₹199/mo &amp; Unlock Pro");
    expect(proHtml).not.toContain("Pay ₹199/mo &amp; Unlock Pro");
    expect(proHtml).toContain("All Features Unlocked");
  });

  it("keeps Playground locked by default on Free Starter (Console only), pins Plan & Billing cleanly to sidebar bottom without duplicate Need Help, and renders zero duplicate ScreenLoaderCard overlays inside subpages", () => {
    const root = path.resolve(__dirname, "../..");
    const playgroundSrc = fs.readFileSync(
      path.join(root, "src/app/playground/page.tsx"),
      "utf8"
    );
    expect(playgroundSrc).toContain("const [proExamsAllowed, setProExamsAllowed] = useState(false);");
    expect(playgroundSrc).toContain("Browser Code Playground");
    expect(playgroundSrc).toContain('href="/challenges"');
    expect(playgroundSrc).toContain('href="/pricing?upgrade=pro"');

    const appShellSrc = fs.readFileSync(
      path.join(root, "src/components/roleloop/AppShell.tsx"),
      "utf8"
    );
    expect(appShellSrc).toContain("justify-between");
    expect(appShellSrc).not.toContain("Need Help?");
    expect(appShellSrc).toContain("Plan &amp; Billing");

    const toolsSrc = fs.readFileSync(path.join(root, "src/app/tools/page.tsx"), "utf8");
    const workspaceSrc = fs.readFileSync(path.join(root, "src/app/workspace/page.tsx"), "utf8");
    const groupWorkspaceSrc = fs.readFileSync(
      path.join(root, "src/app/groups/[groupId]/workspace/page.tsx"),
      "utf8"
    );
    const loadingSrc = fs.readFileSync(path.join(root, "src/app/loading.tsx"), "utf8");

    expect(toolsSrc).not.toContain("<ScreenLoaderCard");
    expect(workspaceSrc).not.toContain("<ScreenLoaderCard");
    expect(groupWorkspaceSrc).not.toContain("<ScreenLoaderCard");
    expect(loadingSrc).not.toContain("<ScreenLoaderCard");

    // AppShell must lock Pro-only sidebar items immediately from frame 1 (even before localStorage sync) for unhydrated/free users and unlock for Pro/Demo
    expect(resolveAppShellPlanState(null).isProLocked).toBe(true);
    expect(resolveAppShellPlanState(makeStudent({ planTier: "free_trial" })).isProLocked).toBe(true);
    expect(
      resolveAppShellPlanState(
        makeStudent({ planTier: "pro", proActivatedAt: new Date().toISOString() })
      ).isProLocked
    ).toBe(false);

    // Beginner UX & Copy checks (Hero, Onboarding, AppShell Simple View, Playground, Workspace)
    const launchSrc = fs.readFileSync(
      path.join(root, "src/components/landing/LaunchExperience.tsx"),
      "utf8"
    );
    expect(launchSrc).not.toContain("0. Learn Basics Visually");
    expect(launchSrc).not.toContain("50s");
    expect(launchSrc).toContain("Inside RoleLoop");
    expect(launchSrc).not.toContain("/demo-walkthrough.mp4");
    expect(launchSrc).toContain("Preview RoleLoop workflow steps");
    expect(launchSrc).toContain("Zero coding experience needed for Day 1");

    const onboardingSrc = fs.readFileSync(
      path.join(root, "src/app/onboarding/page.tsx"),
      "utf8"
    );
    expect(onboardingSrc).toContain("Starting from Zero");
    expect(onboardingSrc).toContain("Know Basics");
    expect(onboardingSrc).toContain("Portfolio Username (optional)");
    expect(onboardingSrc).toContain("Customize branch &amp; role");
    expect(onboardingSrc).not.toContain("Customize branch, role &amp; password");

    expect(appShellSrc).not.toContain("Simple View");
    expect(appShellSrc).not.toContain("Full Company View");
    expect(appShellSrc).not.toContain("YOUR STAGE");
    expect(appShellSrc).toContain('label: "AI Suite"');
    expect(appShellSrc).toContain('label: "Learn"');
    expect(appShellSrc).toContain('label: "Practice"');
    expect(appShellSrc).toContain('label: "Get Hired"');
    expect(appShellSrc).not.toContain("Active Project");
    expect(appShellSrc).not.toContain("<ExploreMenu");
    expect(appShellSrc).not.toContain("<ContinueLearningShelf");
    expect(appShellSrc).toContain('aria-label="Account menu"');

    const visualStudioSrc = fs.readFileSync(
      path.join(root, "src/components/learn/VisualStudioShell.tsx"),
      "utf8"
    );
    expect(visualStudioSrc).toContain("Explore Topics");
    expect(visualStudioSrc).toContain("Take Topic Quiz");
    expect(visualStudioSrc).not.toContain("<CheatsheetModal");

    expect(playgroundSrc).toContain("Pick Language");
    expect(playgroundSrc).toContain("LanguageIconBar");
    expect(playgroundSrc).toContain("getFiveLineStarters");
    expect(playgroundSrc).not.toContain("press Ctrl+Enter");

    const dictSrc = fs.readFileSync(
      path.join(root, "src/components/roleloop/PlainEnglishDictionary.tsx"),
      "utf8"
    );
    const portfolioActionsSrc = fs.readFileSync(
      path.join(root, "src/components/portfolio/PortfolioActions.tsx"),
      "utf8"
    );
    const toolsPageSrc = fs.readFileSync(
      path.join(root, "src/app/tools/page.tsx"),
      "utf8"
    );
    const flowDiagramSrc = fs.readFileSync(
      path.join(root, "src/components/flow/FlowBlueprintDiagram.tsx"),
      "utf8"
    );
    const tourBtnSrc = fs.readFileSync(
      path.join(root, "src/components/roleloop/LobbyWalkthrough.tsx"),
      "utf8"
    );
    expect(workspaceSrc).toContain("Almost there! Check these 1");
    expect(workspaceSrc).toContain("Done for today!");
    expect(workspaceSrc).toContain("AI & 2026");
    expect(workspaceSrc).not.toContain("PlainEnglishHeaderButton");
    expect(dictSrc).not.toContain("What do these words mean?");
    expect(dictSrc).not.toContain("Hinglish");
    expect(portfolioActionsSrc).not.toContain("Copy Recruiter Link");
    expect(portfolioActionsSrc).not.toContain("Save / Print PDF Certificate");
    expect(toolsPageSrc).not.toContain("Recommended (");
    expect(flowDiagramSrc).toContain("displayedStages");
    expect(tourBtnSrc).toContain("btn-tour-blink");
    expect(workspaceSrc).toContain("Simple Task");
    expect(workspaceSrc).toContain("Task Explanation");
    expect(workspaceSrc).toContain('data-tour="ws-editor"');
    expect(workspaceSrc).not.toContain("Explore Other Roles");
    expect(workspaceSrc).not.toContain("SquadPulseBar");
    expect(workspaceSrc).not.toContain("AiLiveLabWorkbench");
    expect(launchSrc).toContain("rl-hero-enter");
    expect(launchSrc).toContain("rl-stage-enter");
    expect(launchSrc).not.toContain("<video");
    expect(launchSrc).not.toContain("Try Interactive Demo");
    expect(launchSrc).not.toContain("Demo Password");
    expect(launchSrc).not.toContain("Authentication Required");

    // Seeded verified Sample Portfolio (@priya_strict) never 404s
    resetStoreForTests();
    const priyaPortfolio = getPortfolioByUsername("priya_strict");
    expect(priyaPortfolio).not.toBeNull();
    expect(priyaPortfolio!.dailyDeliverables.length).toBeGreaterThanOrEqual(3);

    // StudentAuthCard hides disabled OAuth buttons cleanly and uses standard aarav@college.edu placeholder
    const authNoOAuth = renderToStaticMarkup(
      React.createElement(StudentAuthCard, {
        mode: "register",
        onModeChange: () => {},
        googleOAuthEnabled: false,
        githubOAuthEnabled: false,
        onForgotPassword: () => {},
        onAuthComplete: () => {},
      })
    );
    expect(authNoOAuth).not.toContain("Continue with Google");
    expect(authNoOAuth).not.toContain("Continue with GitHub");
    expect(authNoOAuth).toContain("aarav@college.edu");

    const authGoogleOnly = renderToStaticMarkup(
      React.createElement(StudentAuthCard, {
        mode: "register",
        onModeChange: () => {},
        googleOAuthEnabled: true,
        githubOAuthEnabled: false,
        onForgotPassword: () => {},
        onAuthComplete: () => {},
      })
    );
    expect(authGoogleOnly).toContain("Continue with Google");
    expect(authGoogleOnly).not.toContain("Continue with GitHub");

    // Upgraded A-to-Z SqlCanvasEngine renders 4-way row-to-card badge, Replay, Play, and Next Lesson button (without Follow/Zoom/Fit clutter)
    const firstSqlLesson = SQL_VISUAL_TRACK.modules[0]!.lessons[0]!;
    const sqlHtml = renderToStaticMarkup(
      React.createElement(SqlCanvasEngine, {
        lesson: firstSqlLesson,
        stepIdx: firstSqlLesson.steps.length - 1,
        onStepChange: () => {},
        autoplay: false,
        onToggleAutoplay: () => {},
        onReplay: () => {},
        onOpenSqlSandbox: () => {},
        nextLessonTitle: "Tables, rows & columns",
        onNextLesson: () => {},
      })
    );
    expect(sqlHtml).toContain("rows →");
    expect(sqlHtml).toContain("cards");
    expect(sqlHtml).not.toContain("Follow");
    expect(sqlHtml).not.toContain("Fit ·");
    expect(sqlHtml).toContain("Next: Tables, rows &amp; columns");

    // Upgraded A-to-Z AlgoCanvasEngine renders Vertical Stack Tower, Linked List Heap Memory, Connected Rail & Replay (without Follow/Zoom/Fit clutter)
    const recursionLesson = ALGO_VISUAL_TRACK.modules[0]!.lessons.find(
      (l) => l.id === "algo-recursion"
    )!;
    const recursionHtml = renderToStaticMarkup(
      React.createElement(AlgoCanvasEngine, {
        lesson: recursionLesson,
        stepIdx: 0,
        onStepChange: () => {},
        algoLang: "java",
        onAlgoLangChange: () => {},
        autoplay: false,
        onToggleAutoplay: () => {},
        onReplay: () => {},
        onOpenPythonSandbox: () => {},
        nextLessonTitle: "Divide & Conquer",
        onNextLesson: () => {},
      })
    );
    expect(recursionHtml).toContain("Algo Lab Stage");
    expect(recursionHtml).toContain("CALL STACK (LIFO)");
    expect(recursionHtml).toContain("In this lesson");
    expect(recursionHtml).not.toContain("Follow");

    const linkedListLesson = ALGO_VISUAL_TRACK.modules[2]!.lessons[0]!;
    const linkedHtml = renderToStaticMarkup(
      React.createElement(AlgoCanvasEngine, {
        lesson: linkedListLesson,
        stepIdx: linkedListLesson.steps.length - 1,
        onStepChange: () => {},
        algoLang: "python",
        onAlgoLangChange: () => {},
        autoplay: false,
        onToggleAutoplay: () => {},
        onReplay: () => {},
        onOpenPythonSandbox: () => {},
        nextLessonTitle: "Doubly Linked Lists",
        onNextLesson: () => {},
      })
    );
    expect(linkedHtml).toContain("In Memory (Heap Addresses)");
    expect(linkedHtml).toContain("0x14");
    expect(linkedHtml).toContain("Next: Doubly Linked Lists");

    // SystemDesignCanvasEngine renders isometric entities, single Play -> Replay control (no Pause), load meters & zero hover bloat
    const sdLesson = SYSDESIGN_VISUAL_TRACK.modules[0]!.lessons[0]!;
    const sdHtml = renderToStaticMarkup(
      React.createElement(SystemDesignCanvasEngine, {
        lesson: sdLesson,
        stepIdx: 0,
        onStepChange: () => {},
        autoplay: false,
        playCompleted: false,
        onToggleAutoplay: () => {},
        paused: false,
        onTogglePaused: () => {},
        onReplay: () => {},
        nextLessonTitle: "Latency & Throughput",
        onNextLesson: () => {},
      })
    );
    expect(sdHtml).toContain("Play");
    expect(sdHtml).not.toContain(">Pause<");
    expect(sdHtml).toContain("STEP 1 /");
    expect(sdHtml).toContain("What changed");
    expect(sdHtml).not.toContain("Hover or tap any server");

    const sdDoneHtml = renderToStaticMarkup(
      React.createElement(SystemDesignCanvasEngine, {
        lesson: sdLesson,
        stepIdx: sdLesson.steps.length - 1,
        onStepChange: () => {},
        autoplay: false,
        playCompleted: true,
        onToggleAutoplay: () => {},
        paused: false,
        onTogglePaused: () => {},
        onReplay: () => {},
        nextLessonTitle: "Latency & Throughput",
        onNextLesson: () => {},
      })
    );
    expect(sdDoneHtml).toContain("Replay");

    // Logged-out /pricing must render Start Day 1 Free & 5-Day Free Access, NOT 5d Left or Continue Project 1 Trial
    const loggedOutPricingHtml = renderToStaticMarkup(
      React.createElement(PricingPlansSection, {
        currentUser: null,
        planStatus: getUserPlanStatus(null),
      })
    );
    expect(loggedOutPricingHtml).toContain("5-Day Free Access");
    expect(loggedOutPricingHtml).toContain("Start Day 1 Free");
    expect(loggedOutPricingHtml).not.toContain("5d Left");
    expect(loggedOutPricingHtml).not.toContain("Continue Project 1 Trial");

    // BeginnerExplainCard on Java Lesson 1 with plain English "with" must NOT trigger SQL CTE / Window Function
    const javaExplainHtml = renderToStaticMarkup(
      React.createElement(BeginnerExplainCard, {
        searchSource: "Variables store values with a fixed kind like int count = 5; String name = \"Aarav\";",
      })
    );
    expect(javaExplainHtml).toContain("Variable");
    expect(javaExplainHtml).not.toContain("CTE / Window Function");

    // Utilities live cleanly in the unified Account menu (zero duplicates across header & sidebar)
    const appShellRaw = fs.readFileSync(
      path.join(process.cwd(), "src/components/roleloop/AppShell.tsx"),
      "utf8"
    );
    expect(appShellRaw).toContain('aria-label="Account menu"');
    expect(appShellRaw).toContain("Help &amp; Support");
    expect(appShellRaw).toContain("Privacy &amp; Data");
    expect(appShellRaw).toContain("RoleLoopBrand");
    expect(appShellRaw).toContain('aria-label="Mobile app navigation"');
    expect(appShellRaw).toContain("Log Out");
    expect(appShellRaw).toContain('aria-labelledby="rl-idle-dialog-title"');
    expect(appShellRaw).toContain("Auto-logout in {formatted}");
    expect(appShellRaw).toContain("inactive for 5 minutes");
    expect(appShellRaw).toContain("Continue Session");
    expect(appShellRaw).toContain('action: "refresh_session"');

    expect(launchSrc).toContain("92/100 ATS Resume");
    expect(launchSrc).toContain("92 / 100 ATS READY");
    expect(launchSrc).not.toContain("100/100 ATS");
    expect(launchSrc).not.toContain("100 / 100 ATS");

    const publicChromeRaw = fs.readFileSync(
      path.join(process.cwd(), "src/components/landing/PublicPageChrome.tsx"),
      "utf8"
    );
    expect(publicChromeRaw).toContain("hidden sm:inline\">Home");
    expect(publicChromeRaw).toContain("flex-wrap items-center gap-1.5");
  });
});
