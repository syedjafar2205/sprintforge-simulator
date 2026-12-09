import { beforeEach, describe, expect, it } from "vitest";
import { POST as postDaily } from "../../src/app/api/daily/route";
import { GET as getGroups, POST as postGroups } from "../../src/app/api/groups/route";
import { signSessionToken } from "../../src/domain/security";
import {
  activateStudentFreeTrial,
  activateStudentProSubscription,
  getStudentDailyWorkspace,
  registerStudent,
  resetStoreForTests,
} from "../../src/repositories/store";

function jsonReq(url: string, body: unknown, cookie: string) {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie,
    },
    body: JSON.stringify(body),
  });
}

describe("Rolling Rooms & 5-Day Fast-Track API routes", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("enforces Option A unlock_bonus_day rules and Pro gate on set_pace_mode in /api/daily", async () => {
    const freeStudent = registerStudent({
      name: "Free Trial Student",
      email: "free.fast@college.edu",
      isIndividualLearner: true,
      graduationYear: 2027,
      githubUsername: "free_fast_1",
      emailVerified: true,
      requirePlanSelection: true,
    }).user;
    activateStudentFreeTrial(freeStudent.id);
    const cookie = `roleloop_session=${signSessionToken({ id: freeStudent.id, type: "student" })}`;

    // 1. Fails 400 before today's task is completed
    const earlyRes = await postDaily(
      jsonReq("http://localhost/api/daily", { action: "unlock_bonus_day" }, cookie)
    );
    expect(earlyRes.status).toBe(400);

    // 2. Complete Day 1 cleanly
    const ws = getStudentDailyWorkspace(freeStudent.id);
    const d1 = ws.dailyState.todayTask!;
    const subRes = await postDaily(
      jsonReq(
        "http://localhost/api/daily",
        {
          action: "submit",
          taskId: d1.id,
          ciStatus: "passed",
          payload: { notes: d1.expectedResultExample! },
        },
        cookie
      )
    );
    expect(subRes.status).toBe(200);

    // 3. +1 bonus unlock succeeds once today
    const bonus1 = await postDaily(
      jsonReq("http://localhost/api/daily", { action: "unlock_bonus_day" }, cookie)
    );
    expect(bonus1.status).toBe(200);
    const bonus1Json = (await bonus1.json()) as {
      workspace: { dailyState: { currentCalendarDay: number; roomPaceBadge: string; bonusUnlocksRemainingToday: number } };
    };
    expect(bonus1Json.workspace.dailyState.currentCalendarDay).toBe(2);
    expect(bonus1Json.workspace.dailyState.roomPaceBadge).toBe("express_self_paced");
    expect(bonus1Json.workspace.dailyState.bonusUnlocksRemainingToday).toBe(0);

    // 4. Complete Day 2, then second unlock on same calendar day MUST fail 400
    const d2 = getStudentDailyWorkspace(freeStudent.id).dailyState.todayTask!;
    const sub2 = await postDaily(
      jsonReq(
        "http://localhost/api/daily",
        {
          action: "submit",
          taskId: d2.id,
          ciStatus: "passed",
          payload: { notes: d2.expectedResultExample! },
        },
        cookie
      )
    );
    expect(sub2.status).toBe(200);
    const bonus2 = await postDaily(
      jsonReq("http://localhost/api/daily", { action: "unlock_bonus_day" }, cookie)
    );
    expect(bonus2.status).toBe(400);

    // 5. Pro set_pace_mode toggles cleanly
    activateStudentProSubscription({
      userId: freeStudent.id,
      razorpayOrderId: "order_test_pace",
      razorpayPaymentId: "pay_test_pace",
    });
    const paceRes = await postDaily(
      jsonReq("http://localhost/api/daily", { action: "set_pace_mode", paceMode: "express_5d" }, cookie)
    );
    expect(paceRes.status).toBe(200);
  });

  it("supports quick_match, cheer, merge_room, rollingRooms GET summary, and Pro-gated private squad creation in /api/groups", async () => {
    const freeStudent = registerStudent({
      name: "Room Joiner",
      email: "room.join@college.edu",
      isIndividualLearner: true,
      graduationYear: 2027,
      githubUsername: "room_joiner_1",
      emailVerified: true,
      careerTrack: "fullstack_backend",
      requirePlanSelection: true,
    }).user;
    activateStudentFreeTrial(freeStudent.id);
    const freeCookie = `roleloop_session=${signSessionToken({ id: freeStudent.id, type: "student" })}`;

    // Free student can list rolling rooms and Quick Match into Day 1!
    const listRes = await getGroups(
      new Request("http://localhost/api/groups", { headers: { cookie: freeCookie } })
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      rollingRooms?: { openRooms: unknown[]; inMatchCount: number };
    };
    expect(listJson.rollingRooms?.openRooms.length).toBeGreaterThanOrEqual(1);

    const qmRes = await postGroups(
      jsonReq("http://localhost/api/groups", { action: "quick_match" }, freeCookie)
    );
    expect(qmRes.status).toBe(200);
    const qmJson = (await qmRes.json()) as {
      group: { id: string; isRollingPublicRoom?: boolean };
      room: { humanSeats: number; rosterSlots: unknown[] };
    };
    expect(qmJson.group.isRollingPublicRoom).toBe(true);
    expect(qmJson.room.humanSeats).toBeGreaterThanOrEqual(1);
    expect(qmJson.room.rosterSlots).toHaveLength(14);

    // Cheer action increments room cheer count cleanly
    const cheerRes = await postGroups(
      jsonReq(
        "http://localhost/api/groups",
        { action: "cheer", groupId: qmJson.group.id },
        freeCookie
      )
    );
    expect(cheerRes.status).toBe(200);
    const cheerJson = (await cheerRes.json()) as { group: { cheersCount?: number } };
    expect(cheerJson.group.cheersCount).toBe(1);

    // Merge action responds 200 cleanly
    const mergeRes = await postGroups(
      jsonReq("http://localhost/api/groups", { action: "merge_room" }, freeCookie)
    );
    expect(mergeRes.status).toBe(200);

    // Creating a custom friend squad requires Pro (403 on Free Starter, 201 on Pro)
    const freeCreateRes = await postGroups(
      jsonReq(
        "http://localhost/api/groups",
        { action: "create", name: "My Private Room", isOpenTeam: false },
        freeCookie
      )
    );
    expect(freeCreateRes.status).toBe(403);

    activateStudentProSubscription({
      userId: freeStudent.id,
      razorpayOrderId: "order_test_squad",
      razorpayPaymentId: "pay_test_squad",
    });
    const proCreateRes = await postGroups(
      jsonReq(
        "http://localhost/api/groups",
        { action: "create", name: "My Pro Private Room", isOpenTeam: false },
        freeCookie
      )
    );
    expect(proCreateRes.status).toBe(201);
  });
});
