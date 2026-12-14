import { describe, expect, it } from "vitest";
import { PLAIN_ENGLISH_GLOSSARY } from "../../src/domain/plain-english";
import {
  EXPRESS_SPRINT_DAYS,
  FOUNDATION_EXPRESS_PROJECTS,
  buildSprintDailyTasks,
  createInitialStudentProgress,
  getVisibleDailyState,
  submitStudentDailyWork,
  unlockBonusDayForStudent,
} from "../../src/domain/progression";
import {
  GHOST_RECLAIM_HOURS,
  ROLLING_ROOM_OVERFLOW_THRESHOLD,
  buildRoomRosterSlots,
  cheerRollingRoom,
  completeStudentOnboarding,
  createGroup,
  dismissStudentTour,
  getGroupWorkspace,
  getRollingRoomsDirectory,
  getStudentDailyWorkspace,
  joinGroupWithRole,
  listGroups,
  mergeStudentToActiveRoom,
  quickMatchStudentToRollingRoom,
  reclaimInactiveRoomSeats,
  registerStudent,
  resetStoreForTests,
  selectStudentProject,
  selectStudentRoleAndJoinRoom,
  submitStudentDailyTask,
} from "../../src/repositories/store";

describe("5-Day Express Projects (1-4), Option A Fast-Track & Mobile Briefs", () => {
  it("creates continuous 5-day tasks (no weekend pauses) for Express Projects 1-4 and ships Project 1 on Day 5", () => {
    expect(FOUNDATION_EXPRESS_PROJECTS).toBe(4);
    expect(EXPRESS_SPRINT_DAYS).toBe(5);

    let prog = createInitialStudentProgress(
      "u-express-1",
      0,
      "2026-12-09",
      "fullstack_backend",
      "express_5d"
    );
    expect(prog.paceMode).toBe("express_5d");
    expect(prog.tasks).toHaveLength(5);
    expect(prog.tasks.every((t) => !t.isWeekend)).toBe(true);
    expect(prog.tasks.map((t) => t.calendarDay)).toEqual([1, 2, 3, 4, 5]);

    // Concise mobile brief constraint: <= 2 sentences + 3 short bullets (<= 12 words)
    for (const t of prog.tasks) {
      expect(t.bulletPoints).toHaveLength(3);
      for (const bullet of t.bulletPoints ?? []) {
        const words = bullet.trim().split(/\s+/).length;
        expect(words).toBeLessThanOrEqual(12);
      }
      const sentences = (t.plainEnglishSummary ?? "")
        .split(/[.!?]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      expect(sentences.length).toBeGreaterThanOrEqual(1);
      expect(sentences.length).toBeLessThanOrEqual(2);
    }

    // Option A Fast-Track: cannot unlock before completing today's task
    expect(() => unlockBonusDayForStudent(prog, "2026-12-09")).toThrow(/complete today/i);

    // Complete Day 1
    const d1 = prog.tasks[0];
    const r1 = submitStudentDailyWork(
      prog,
      d1.id,
      { notes: d1.expectedResultExample! },
      "passed",
      "2026-12-09"
    );
    expect(r1.evaluation.passed).toBe(true);
    prog = r1.progress;

    // Day 2 still locked normally, until Option A (+1 bonus/day) is triggered
    prog = unlockBonusDayForStudent(prog, "2026-12-09");
    expect(prog.demoDayOffset).toBe(1);
    expect(prog.roomPaceBadge).toBe("express_self_paced");
    expect(prog.bonusUnlocksUsedToday).toBe(1);
    expect(getVisibleDailyState(prog, "2026-12-09").currentCalendarDay).toBe(2);

    // Complete Day 2, then second unlock on SAME day must fail
    const d2 = prog.tasks[1];
    const r2 = submitStudentDailyWork(
      prog,
      d2.id,
      { notes: d2.expectedResultExample! },
      "passed",
      "2026-12-09"
    );
    expect(r2.evaluation.passed).toBe(true);
    prog = r2.progress;
    expect(() => unlockBonusDayForStudent(prog, "2026-12-09")).toThrow(/per calendar day|already used|limit/i);

    // Next calendar day allows +1 bonus again; finishing D3, D4, D5 ships Project 1 cleanly!
    const d3 = prog.tasks[2];
    prog = submitStudentDailyWork(prog, d3.id, { notes: d3.expectedResultExample! }, "passed", "2026-12-10").progress;
    prog = unlockBonusDayForStudent(prog, "2026-12-10");
    const d4 = prog.tasks[3];
    prog = submitStudentDailyWork(prog, d4.id, { notes: d4.expectedResultExample! }, "passed", "2026-12-10").progress;
    const d5 = prog.tasks[4];
    const shipRes = submitStudentDailyWork(prog, d5.id, { notes: d5.expectedResultExample! }, "passed", "2026-12-11");
    expect(shipRes.evaluation.passed).toBe(true);
    expect(shipRes.progress.completedProjectsCount).toBe(1);
    expect(shipRes.progress.projectNumber).toBe(2);
    expect(shipRes.progress.sprintNumber).toBe(1);
    expect(shipRes.progress.tasks).toHaveLength(5);
  });

  it("defaults Projects 5-100 to full_sprint (14 cal / 10 working days) while supporting express_5d toggle", () => {
    const fullTasks = buildSprintDailyTasks(5, 1, "backend");
    expect(fullTasks).toHaveLength(14);
    expect(fullTasks.filter((t) => !t.isWeekend)).toHaveLength(10);

    const expressP5 = buildSprintDailyTasks(5, 1, "backend", "express_5d");
    expect(expressP5).toHaveLength(5);
    expect(expressP5.every((t) => !t.isWeekend)).toBe(true);
  });

  it("provides plain simpleMeaning and everydayExample on every glossary term with zero Hinglish wording", () => {
    expect(PLAIN_ENGLISH_GLOSSARY.length).toBeGreaterThan(10);
    for (const term of PLAIN_ENGLISH_GLOSSARY) {
      expect(term.simpleMeaning.trim().length).toBeGreaterThan(8);
      expect(term.everydayExample.trim().length).toBeGreaterThan(8);
      expect("hinglishMeaning" in term).toBe(false);
    }
  });
});

describe("Rolling 14-Slot Daily Rooms, Role-Affinity Quick Match, AI Drop-In & 36h Reclaim", () => {
  it("auto-spawns Room #2 when Room #1 hits 10/14, packs 100 backend-skewed students cleanly into 14-seat rooms, and builds 14 AI/Human slots", () => {
    resetStoreForTests();
    expect(ROLLING_ROOM_OVERFLOW_THRESHOLD).toBe(10);
    expect(GHOST_RECLAIM_HOURS).toBe(36);

    const students: string[] = [];
    for (let i = 0; i < 100; i++) {
      const reg = registerStudent({
        name: `Hall Coder ${i}`,
        email: `hall_${i}@campus.in`,
        isIndividualLearner: true,
        graduationYear: 2027,
        githubUsername: `hall_coder_${i}`,
        emailVerified: true,
        careerTrack: "fullstack_backend",
      });
      students.push(reg.user.id);
    }

    // First 9 students join Room #1 -> only 1 open public room exists
    for (let i = 0; i < 9; i++) {
      quickMatchStudentToRollingRoom(students[i], "fullstack_backend");
    }
    const dirAt9 = getRollingRoomsDirectory("inst-open-cohort");
    expect(dirAt9.openRooms).toHaveLength(1);
    expect(dirAt9.openRooms[0].humanSeats).toBe(9);

    // 10th student crosses overflow threshold (10/14) -> auto-spawns Room #2 cleanly
    const match10 = quickMatchStudentToRollingRoom(students[9], "fullstack_backend");
    expect(match10.room.humanSeats).toBe(10);
    const dirAt10 = getRollingRoomsDirectory("inst-open-cohort");
    expect(dirAt10.openRooms).toHaveLength(2);
    expect(dirAt10.openRooms.some((r) => r.humanSeats === 10)).toBe(true);
    expect(dirAt10.openRooms.some((r) => r.humanSeats === 0)).toBe(true);

    // Quick-match remaining 90 students (all backend-skewed) -> pack tightly into 7 full 14/14 rooms + partial Room #8
    for (let i = 10; i < 100; i++) {
      quickMatchStudentToRollingRoom(students[i], "fullstack_backend");
    }
    const dirAt100 = getRollingRoomsDirectory("inst-open-cohort");
    expect(dirAt100.inMatchCount).toBe(7); // 7 * 14 = 98
    expect(dirAt100.activeHumansTotal).toBe(100);
    expect(dirAt100.openRooms.length).toBeLessThanOrEqual(2);
    const partialRoom = dirAt100.openRooms.find((r) => r.humanSeats > 0);
    expect(partialRoom?.humanSeats).toBe(2);

    // Roster slots always total 14: 2 Humans + 12 deterministic 🤖 AI Co-Workers
    const roster = buildRoomRosterSlots(partialRoom!.group.id);
    expect(roster).toHaveLength(14);
    expect(roster.filter((s) => !s.isBot)).toHaveLength(2);
    expect(roster.filter((s) => s.isBot)).toHaveLength(12);
    expect(roster.some((s) => s.isBot && s.teammateName.startsWith("🤖 AI"))).toBe(true);

    // Cheer increments counter cleanly
    const cheered = cheerRollingRoom(partialRoom!.group.id, students[99]);
    expect(cheered.cheersCount).toBe(1);
  });

  it("reclaims >=36h inactive public seats while preserving StudentProgress and never kicks private invite friends", () => {
    resetStoreForTests();
    const s1 = registerStudent({
      name: "Idle Public",
      email: "idle.pub@test.in",
      isIndividualLearner: true,
      graduationYear: 2027,
      githubUsername: "idle_pub_1",
      emailVerified: true,
    }).user;
    const s2 = registerStudent({
      name: "Private Friend",
      email: "priv.friend@test.in",
      isIndividualLearner: true,
      graduationYear: 2027,
      githubUsername: "priv_friend_1",
      emailVerified: true,
    }).user;

    const now = new Date();
    const pubJoin = quickMatchStudentToRollingRoom(s1.id, "fullstack_backend", now);
    // Complete Day 1 so StudentProgress has earned progress
    const ws1 = getStudentDailyWorkspace(s1.id);
    const d1 = ws1.dailyState.todayTask!;
    submitStudentDailyTask(s1.id, d1.id, { notes: d1.expectedResultExample! }, "passed");

    // Private friend joins a private invite squad (isRollingPublicRoom = false)
    const { group: privGroup } = createGroup({
      name: "Hostel Best Friends",
      mentorId: s2.id,
      githubRepoUrl: "https://github.com/roleloop-templates/shopfast",
      isOpenTeam: false,
    });
    joinGroupWithRole(privGroup.id, s2.id, "backend");

    // Jump +37 hours later -> public room seat reclaimed, private squad seat untouched!
    const later = new Date(Date.now() + 37 * 3_600_000);
    const reclaimed = reclaimInactiveRoomSeats(later);
    expect(reclaimed.reclaimedCount).toBeGreaterThanOrEqual(1);
    expect(reclaimed.reclaimedUserIds).toContain(s1.id);
    expect(reclaimed.reclaimedUserIds).not.toContain(s2.id);

    // Public room seat is freed
    const pubRosterAfter = buildRoomRosterSlots(pubJoin.group.id);
    expect(pubRosterAfter.filter((s) => !s.isBot)).toHaveLength(0);

    // StudentProgress is 100% preserved even after reclaim!
    const wsAfter = getStudentDailyWorkspace(s1.id);
    expect(wsAfter.dailyState.completedTasks).toHaveLength(1);

    // Private squad friend stays safely seated
    const privWs = getGroupWorkspace(privGroup.id);
    expect(privWs.memberships.some((m) => m.userId === s2.id)).toBe(true);
  });

  it("merges an active student from a low-population room (<7) into an active fuller room", () => {
    resetStoreForTests();
    const fullerStudents: string[] = [];
    for (let i = 0; i < 8; i++) {
      fullerStudents.push(
        registerStudent({
          name: `Active Dev ${i}`,
          email: `act_${i}@test.in`,
          isIndividualLearner: true,
          graduationYear: 2027,
          githubUsername: `act_dev_${i}`,
          emailVerified: true,
        }).user.id
      );
      quickMatchStudentToRollingRoom(fullerStudents[i], "fullstack_backend");
    }

    // Spawn a second room manually and put 1 lone student into it
    const loner = registerStudent({
      name: "Loner Dev",
      email: "loner@test.in",
      isIndividualLearner: true,
      graduationYear: 2027,
      githubUsername: "loner_dev",
      emailVerified: true,
    }).user;

    const { group: smallRoom } = createGroup({
      name: "Room #99 · ShopFast",
      mentorId: "mentor-1",
      institutionId: "inst-open-cohort",
      githubRepoUrl: "https://github.com/roleloop-templates/shopfast",
      isOpenTeam: true,
      isRollingPublicRoom: true,
      roomNumber: 99,
    });
    joinGroupWithRole(smallRoom.id, loner.id, "frontend");

    const merged = mergeStudentToActiveRoom(loner.id);
    expect(merged.merged).toBe(true);
    expect(merged.group.id).not.toBe(smallRoom.id);
    expect(merged.room.humanSeats).toBe(9);
  });

  it("defers role assignment on student registration/onboarding until student completes walkthrough & selects role", () => {
    resetStoreForTests();
    const reg = registerStudent({
      name: "Walkthrough Student",
      email: "wt.student@test.in",
      isIndividualLearner: true,
      requireOnboarding: true,
      graduationYear: 2027,
      emailVerified: true,
    });
    expect(reg.user.roleSelected).toBe(false);
    expect(reg.assignedRole).toBeNull();

    const onboarded = completeStudentOnboarding(reg.user.id, {
      name: "Walkthrough Student",
      joiningMode: "campus",
      institutionCode: "VIT-2026",
      graduationYear: 2027,
      skillLevel: "zero",
      careerTrack: "fullstack_backend",
    });
    expect(onboarded.redirectTo).toBe("/workspace");
    expect(onboarded.user.roleSelected).toBe(false);
    expect(onboarded.user.projectSelected).toBe(false);

    // Selecting live project sets projectSelected=true; selecting role sets roleSelected=true & joins room
    const withProject = selectStudentProject(reg.user.id, 1);
    expect(withProject.user.projectSelected).toBe(true);

    const selected = selectStudentRoleAndJoinRoom(reg.user.id, "frontend");
    expect(selected.assignedRole).toBe("frontend");
    expect(selected.workspace.user.roleSelected).toBe(true);
    expect(selected.workspace.progress.roleId).toBe("frontend");

    // Cross-device tour dismissal persists on User record cleanly
    const afterLobbyTour = dismissStudentTour(reg.user.id, "lobby");
    expect(afterLobbyTour.lobbyTourDone).toBe(true);
    const afterWsTour = dismissStudentTour(reg.user.id, "workspace");
    expect(afterWsTour.wsTourDone).toBe(true);
  });
});
