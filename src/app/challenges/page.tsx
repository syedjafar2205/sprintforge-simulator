"use client";

import React, { useEffect, useState } from "react";
import { CodingArena } from "../../components/challenges/CodingArena";
import { AppShell } from "../../components/roleloop/AppShell";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../../components/roleloop/SessionGuard";
import { getUserPlanStatus } from "../../domain/plans";
import type { InterviewBankAttempt, User } from "../../domain/types";

export default function CodingArenaPage() {
  const [arenaUser, setArenaUser] = useState<User | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem("roleloop_user");
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  });
  const [proUnlocked, setProUnlocked] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      const raw = localStorage.getItem("roleloop_user");
      const u = raw ? (JSON.parse(raw) as User) : null;
      return u ? getUserPlanStatus(u).canUseExamsAndQuestions : false;
    } catch {
      return false;
    }
  });
  const [userIdScope, setUserIdScope] = useState("anon");
  const [attempts, setAttempts] = useState<Record<string, InterviewBankAttempt>>({});
  const [ready, setReady] = useState(false);

  useScreenReady(ready, "Loading Coding Arena...");

  useEffect(() => {
    void Promise.all([
      fetch("/api/daily").then(async (r) => {
        if (r.status === 402) {
          window.location.href = "/pricing";
          return null;
        }
        if (r.status === 401 || r.status === 403) {
          window.location.href = "/?login=required";
          return null;
        }
        return r.ok ? ((await r.json()) as { user?: User }) : null;
      }),
      fetch("/api/tools/state")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(
        ([dailyData, toolsData]: [
          { user?: User } | null,
          { workspace?: { interviewBankAttempts?: Record<string, InterviewBankAttempt> } } | null,
        ]) => {
          const uid = dailyData?.user?.id || "anon";
          setUserIdScope(uid);
          if (dailyData?.user) {
            setArenaUser(dailyData.user);
            setProUnlocked(getUserPlanStatus(dailyData.user).canUseExamsAndQuestions);
            try {
              localStorage.setItem("roleloop_user", JSON.stringify(dailyData.user));
              window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
            } catch {
              // ignore storage errors
            }
          }

          let localAttempts: Record<string, InterviewBankAttempt> = {};
          try {
            const raw = localStorage.getItem(`roleloop_pg_bank_${uid}`);
            if (raw) {
              const parsed = JSON.parse(raw) as Record<string, InterviewBankAttempt>;
              if (parsed && typeof parsed === "object") localAttempts = parsed;
            }
          } catch {
            // ignore storage errors
          }
          const cloudAttempts =
            toolsData?.workspace?.interviewBankAttempts &&
            typeof toolsData.workspace.interviewBankAttempts === "object"
              ? toolsData.workspace.interviewBankAttempts
              : {};
          setAttempts({ ...localAttempts, ...cloudAttempts });
        }
      )
      .finally(() => setReady(true));
  }, []);

  function handleUpdateAttempts(next: Record<string, InterviewBankAttempt>) {
    setAttempts(next);
    try {
      localStorage.setItem(`roleloop_pg_bank_${userIdScope}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_state",
        patch: { interviewBankAttempts: next },
      }),
    }).catch(() => {});
  }

  return (
    <AppShell
      groupName="Coding Arena"
      phaseNumber={1}
      sprintNumber={1}
      currentUser={arenaUser}
    >
      <CodingArena
        attempts={attempts}
        onUpdateAttempts={handleUpdateAttempts}
        proUnlocked={proUnlocked}
        planLoaded={ready}
      />
    </AppShell>
  );
}
