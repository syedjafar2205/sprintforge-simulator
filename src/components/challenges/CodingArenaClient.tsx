"use client";

import React, { useEffect, useState } from "react";
import type { InterviewBankQuestion } from "../../domain/interview-bank-types";
import { getUserPlanStatus } from "../../domain/plans";
import type {
  InterviewBankAttempt,
  SpacedRepetitionItem,
  User,
} from "../../domain/types";
import { AppShell } from "../roleloop/AppShell";
import { useScreenReady } from "../roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../roleloop/SessionGuard";
import { CodingArena } from "./CodingArena";

export function CodingArenaClient({
  publicBank,
}: {
  publicBank: InterviewBankQuestion[];
}) {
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
  const [userIdScope, setUserIdScope] = useState(() => {
    if (typeof window === "undefined") return "anon";
    try {
      const raw = localStorage.getItem("roleloop_user");
      const u = raw ? (JSON.parse(raw) as User) : null;
      return u?.id || "anon";
    } catch {
      return "anon";
    }
  });
  const [attempts, setAttempts] = useState<Record<string, InterviewBankAttempt>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const rawUser = localStorage.getItem("roleloop_user");
      const u = rawUser ? (JSON.parse(rawUser) as User) : null;
      if (!u?.id) return {};
      const rawBank = localStorage.getItem(`roleloop_pg_bank_${u.id}`);
      const parsed = rawBank ? (JSON.parse(rawBank) as Record<string, InterviewBankAttempt>) : null;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });
  const [ready, setReady] = useState(() => {
    if (typeof window === "undefined") return false;
    return Boolean(localStorage.getItem("roleloop_user"));
  });
  const [wrongQueue, setWrongQueue] = useState<SpacedRepetitionItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const rawUser = localStorage.getItem("roleloop_user");
      const u = rawUser ? (JSON.parse(rawUser) as User) : null;
      if (!u?.id) return [];
      const rawQ = localStorage.getItem(`roleloop_wrong_queue_${u.id}`);
      const parsed = rawQ ? (JSON.parse(rawQ) as SpacedRepetitionItem[]) : null;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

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
          {
            workspace?: {
              interviewBankAttempts?: Record<string, InterviewBankAttempt>;
              wrongAnswerQueue?: SpacedRepetitionItem[];
            };
          } | null,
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

          let localQ: SpacedRepetitionItem[] = [];
          try {
            const rawQ = localStorage.getItem(`roleloop_wrong_queue_${uid}`);
            if (rawQ) {
              const parsedQ = JSON.parse(rawQ) as SpacedRepetitionItem[];
              if (Array.isArray(parsedQ)) localQ = parsedQ;
            }
          } catch {
            // ignore storage errors
          }
          const cloudQ = Array.isArray(toolsData?.workspace?.wrongAnswerQueue)
            ? toolsData!.workspace!.wrongAnswerQueue!
            : [];
          const qMap = new Map<string, SpacedRepetitionItem>();
          for (const item of [...localQ, ...cloudQ]) qMap.set(item.id, item);
          setWrongQueue(Array.from(qMap.values()));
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

  function handleUpdateWrongQueue(nextQueue: SpacedRepetitionItem[]) {
    setWrongQueue(nextQueue);
    try {
      localStorage.setItem(`roleloop_wrong_queue_${userIdScope}`, JSON.stringify(nextQueue));
    } catch {
      // ignore storage errors
    }
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_state",
        patch: { wrongAnswerQueue: nextQueue },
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
        questions={publicBank}
        attempts={attempts}
        onUpdateAttempts={handleUpdateAttempts}
        proUnlocked={proUnlocked}
        planLoaded={ready}
        wrongQueue={wrongQueue}
        onUpdateWrongQueue={handleUpdateWrongQueue}
      />
    </AppShell>
  );
}
