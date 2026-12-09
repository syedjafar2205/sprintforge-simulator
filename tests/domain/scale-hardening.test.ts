import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { detectBatchDuplicateSubmissions } from "../../src/domain/plagiarism";
import {
  startVisibilityAwarePoll,
  WORKSPACE_POLL_INTERVAL_MS,
} from "../../src/lib/visibility-polling";
import {
  addInstituteMentorNote,
  advanceStudentDemoDay,
  getInstituteDashboard,
  getIntegrityScanRunCountForTests,
  getStudentDailyWorkspace,
  registerStudent,
  resetStoreForTests,
  resetStudentPasswordByInstitute,
  setPgWriteRecorderForTests,
  shouldWriteLocalDbFile,
  submitStudentDailyTask,
  switchSandboxRole,
  toggleInstituteExamHoliday,
} from "../../src/repositories/store";

describe("Task 1: Cold-start scoped Postgres persistence & local JSON guard", () => {
  const writes: Array<{ table: string; id: string }> = [];

  beforeEach(() => {
    resetStoreForTests();
    writes.length = 0;
    setPgWriteRecorderForTests((table, id) => {
      writes.push({ table, id });
    });
  });

  afterEach(() => {
    setPgWriteRecorderForTests(null);
  });

  it("skips local JSON file dumps when DATABASE_URL is configured", () => {
    expect(shouldWriteLocalDbFile(undefined)).toBe(true);
    expect(shouldWriteLocalDbFile("")).toBe(true);
    expect(shouldWriteLocalDbFile("   ")).toBe(true);
    expect(shouldWriteLocalDbFile("postgresql://user:pass@host/db")).toBe(false);
  });

  it("emits scoped Postgres writes on sprint advance, role switch, exam pause, mentor note, and password reset even when pgHydrated is false", () => {
    const reg = registerStudent({
      name: "Scale Pg Student",
      email: "scale.pg@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "scale_pg_u",
    });
    const uid = reg.user.id;
    reg.user.isDemoAdvanceEnabled = true;
    writes.length = 0;

    // 1. Role switch via sandbox must persist sf_student_progress directly
    switchSandboxRole(uid, "ba");
    expect(writes.some((w) => w.table === "sf_student_progress" && w.id === uid)).toBe(
      true
    );

    // 2. Completing a full sprint (triggering result.advancedTo) must ALSO persist sf_student_progress directly
    let ws = getStudentDailyWorkspace(uid);
    const workingTasks = ws.progress.tasks.filter((t) => !t.isWeekend);
    for (let i = 0; i < workingTasks.length; i++) {
      const task = workingTasks[i];
      while (ws.dailyState.currentCalendarDay < task.calendarDay) {
        ws = advanceStudentDemoDay(uid);
      }
      writes.length = 0;
      const res = submitStudentDailyTask(
        uid,
        task.id,
        {
          notes:
            "Stakeholder BRD business rule and scope: Given valid input when user submits then show success and handle error/empty/0 edge cases.",
          prUrl: "https://github.com/roleloop-templates/shopfast/pull/1",
        },
        "passed"
      );
      expect(res.evaluation.passed).toBe(true);
      expect(
        writes.some((w) => w.table === "sf_student_progress" && w.id === uid)
      ).toBe(true);
      ws = res.workspace;
    }

    // 3. Institute exam pause, mentor note, and password reset must emit direct scoped writes
    writes.length = 0;
    toggleInstituteExamHoliday("inst-vit", true, "Mid-Sem Exams");
    expect(writes.some((w) => w.table === "sf_institutions" && w.id === "inst-vit")).toBe(
      true
    );

    writes.length = 0;
    addInstituteMentorNote("inst-vit", uid, "Keep shipping clean PRs.");
    expect(writes.some((w) => w.table === "sf_notifications")).toBe(true);

    writes.length = 0;
    resetStudentPasswordByInstitute("inst-vit", uid, "CampusPass99");
    expect(writes.some((w) => w.table === "sf_users" && w.id === uid)).toBe(true);
  });
});

describe("Task 3: 3,000-student plagiarism scan performance & dashboard cache", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("detects both exact and near-identical duplicates across 3,000 same-task submissions quickly", () => {
    const samples = Array.from({ length: 2996 }, (_, idx) => ({
      userId: `u-${idx}`,
      studentName: `Student ${idx}`,
      githubUsername: `stu_${idx}`,
      taskTitle: "Implement Checkout Endpoint",
      notes: `Implementation #${idx} using strategy_${idx % 97}_${(idx * 17) % 101} validating item_${idx}_qty and returning clean error code_${idx % 50} for payload_${idx * 13}.`,
    }));

    const sharedNearA =
      "export async function handleCheckoutOrder(cartItems: Array<{ sku: string; qty: number }>, couponCode?: string) { if (!cartItems.length) return { status: 400 }; return { status: 200, count: cartItems.length, coupon: couponCode ?? null }; }";
    const sharedNearB =
      "export async function handleCheckoutOrder(cartItems: Array<{ sku: string; qty: number }>, couponCode?: string) { if (!cartItems.length) return { status: 400 }; return { status: 200, count: cartItems.length, coupon: couponCode ?? 'none' }; }";

    samples.push(
      {
        userId: "u-dup-1",
        studentName: "Dup One",
        githubUsername: "dup_1",
        taskTitle: "Implement Checkout Endpoint",
        notes: sharedNearA,
      },
      {
        userId: "u-dup-2",
        studentName: "Dup Two",
        githubUsername: "dup_2",
        taskTitle: "Implement Checkout Endpoint",
        notes: sharedNearB,
      },
      {
        userId: "u-exact-1",
        studentName: "Exact One",
        githubUsername: "exact_1",
        taskTitle: "Implement Checkout Endpoint",
        notes: "Unique exact copied answer with distinct identifier alpha_beta_gamma_delta_999111222.",
      },
      {
        userId: "u-exact-2",
        studentName: "Exact Two",
        githubUsername: "exact_2",
        taskTitle: "Implement Checkout Endpoint",
        notes: "Unique exact copied answer with distinct identifier alpha_beta_gamma_delta_999111222.",
      }
    );

    const start = performance.now();
    const alerts = detectBatchDuplicateSubmissions(samples);
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(8000);
    expect(
      alerts.some(
        (a) =>
          (a.studentAGithub === "dup_1" && a.studentBGithub === "dup_2") ||
          (a.studentAGithub === "dup_2" && a.studentBGithub === "dup_1")
      )
    ).toBe(true);
    expect(
      alerts.some(
        (a) =>
          (a.studentAGithub === "exact_1" && a.studentBGithub === "exact_2") ||
          (a.studentAGithub === "exact_2" && a.studentBGithub === "exact_1")
      )
    ).toBe(true);
  });

  it("caches institute integrity scan across pagination/search and invalidates when a student submits work", () => {
    const startCount = getIntegrityScanRunCountForTests("inst-vit");
    const page1 = getInstituteDashboard("inst-vit", { page: 1, limit: 5 });
    const page2 = getInstituteDashboard("inst-vit", { page: 2, limit: 5 });
    const searched = getInstituteDashboard("inst-vit", { search: "aarav", limit: 5 });

    expect(getIntegrityScanRunCountForTests("inst-vit")).toBe(startCount + 1);
    expect(page2.duplicateAlerts).toEqual(page1.duplicateAlerts);
    expect(searched.duplicateAlerts).toEqual(page1.duplicateAlerts);

    const reg = registerStudent({
      name: "Scan Cache Student",
      email: "scan.cache@vit.ac.in",
      institutionCode: "VIT-2026",
      password: "Password99",
      githubUsername: "scan_cache_u",
    });
    const ws = getStudentDailyWorkspace(reg.user.id);
    const todayTask = ws.dailyState.todayTask!;
    submitStudentDailyTask(
      reg.user.id,
      todayTask.id,
      {
        notes:
          "Stakeholder BRD business rule and scope: Given valid input when user submits then show success and handle error/empty/0 edge cases.",
        prUrl: "https://github.com/roleloop-templates/shopfast/pull/1",
      },
      "passed"
    );

    getInstituteDashboard("inst-vit", { page: 1, limit: 5 });
    expect(getIntegrityScanRunCountForTests("inst-vit")).toBe(startCount + 2);
  });
});

describe("Task 4: Visibility-aware workspace polling", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("skips polling ticks when tab is hidden, syncs immediately when visible, and uses >=30s default interval", () => {
    vi.useFakeTimers();
    expect(WORKSPACE_POLL_INTERVAL_MS).toBeGreaterThanOrEqual(30_000);

    const listeners = new Map<string, () => void>();
    const fakeDoc = {
      visibilityState: "hidden",
      addEventListener: (ev: string, fn: () => void) => listeners.set(ev, fn),
      removeEventListener: (ev: string) => listeners.delete(ev),
    };

    const tick = vi.fn();
    const stop = startVisibilityAwarePoll(tick, WORKSPACE_POLL_INTERVAL_MS, fakeDoc);

    // While hidden, interval ticks do not fire requests
    vi.advanceTimersByTime(WORKSPACE_POLL_INTERVAL_MS * 2);
    expect(tick).toHaveBeenCalledTimes(0);

    // Switching back to visible triggers an immediate sync
    fakeDoc.visibilityState = "visible";
    listeners.get("visibilitychange")?.();
    expect(tick).toHaveBeenCalledTimes(1);

    // Next visible interval ticks normally
    vi.advanceTimersByTime(WORKSPACE_POLL_INTERVAL_MS);
    expect(tick).toHaveBeenCalledTimes(2);

    stop();
    expect(listeners.size).toBe(0);
    vi.advanceTimersByTime(WORKSPACE_POLL_INTERVAL_MS * 2);
    expect(tick).toHaveBeenCalledTimes(2);
  });
});
