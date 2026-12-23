import { describe, expect, it } from "vitest";
import { DELETE as deleteAccount } from "../../src/app/api/account/route";
import { GET as exportAccount } from "../../src/app/api/account/export/route";
import { GET as getNotifications } from "../../src/app/api/notifications/route";
import { POST as postSubtask } from "../../src/app/api/subtasks/[id]/route";
import { signSessionToken } from "../../src/domain/security";

describe("Previously untested API route smoke & auth guards", () => {
  it("rejects unauthenticated requests with 401 across account, export, notifications, and subtasks", async () => {
    expect((await deleteAccount(new Request("http://localhost/api/account", { method: "DELETE" }))).status).toBe(401);
    expect((await exportAccount(new Request("http://localhost/api/account/export"))).status).toBe(401);
    expect((await getNotifications(new Request("http://localhost/api/notifications"))).status).toBe(401);
    expect(
      (
        await postSubtask(
          new Request("http://localhost/api/subtasks/sub-1", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "submit" }),
          }),
          { params: Promise.resolve({ id: "sub-1" }) }
        )
      ).status
    ).toBe(401);
  });

  it("blocks non-student role from student data export and rejects nonexistent subtask action", async () => {
    const instCookie = `roleloop_session=${signSessionToken({ id: "inst-vit", type: "institute" })}`;
    const exportRes = await exportAccount(
      new Request("http://localhost/api/account/export", { headers: { cookie: instCookie } })
    );
    expect([401, 403]).toContain(exportRes.status);

    const adminCookie = `roleloop_session=${signSessionToken({ id: "superadmin-1", type: "superadmin" })}`;
    const subRes = await postSubtask(
      new Request("http://localhost/api/subtasks/nonexistent-sub-999", {
        method: "POST",
        headers: { cookie: adminCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit" }),
      }),
      { params: Promise.resolve({ id: "nonexistent-sub-999" }) }
    );
    expect([400, 403, 404]).toContain(subRes.status);
  });

  it("returns empty/scoped notifications list for authenticated student or 401 if unknown", async () => {
    const fakeCookie = `roleloop_session=${signSessionToken({ id: "missing-user-notif-test", type: "student" })}`;
    const res = await getNotifications(
      new Request("http://localhost/api/notifications", { headers: { cookie: fakeCookie } })
    );
    expect([200, 401]).toContain(res.status);
  });
});
