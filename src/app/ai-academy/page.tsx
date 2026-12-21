"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AppShell } from "../../components/roleloop/AppShell";
import { useScreenReady } from "../../components/roleloop/ScreenLoader";
import { SESSION_AUTH_EVENT } from "../../components/roleloop/SessionGuard";
import { ALL_AI_ACADEMY_LESSONS } from "../../domain/ai-atlas-tracks";
import { getUserPlanStatus } from "../../domain/plans";
import { clampRealPercent, recordRecentLearning } from "../../lib/recent-learning";
import type { User } from "../../domain/types";

const AiAcademyView = dynamic(
  () => import("../../components/ai-academy/AiAcademyView").then((m) => m.AiAcademyView),
  {
    ssr: false,
    loading: () => (
      <div className="p-4 sm:p-6 space-y-4" aria-busy="true">
        <div className="h-24 rounded-2xl bg-[var(--paper-2)] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-56 rounded-2xl bg-[var(--surface)] border border-[var(--line-soft)] animate-pulse" />
          <div className="h-56 rounded-2xl bg-[var(--surface)] border border-[var(--line-soft)] animate-pulse" />
        </div>
      </div>
    ),
  }
);

export default function AiAcademyPage() {
  const [academyUser, setAcademyUser] = useState<User | null>(() => {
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
      return u ? getUserPlanStatus(u).canUseVisualHub : false;
    } catch {
      return false;
    }
  });
  const [userScope, setUserScope] = useState("anon");
  const [masteredTopicIds, setMasteredTopicIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useScreenReady(ready, "Loading AI & Agentic AI Academy...");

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
          { workspace?: { masteredTopicIds?: string[] } } | null,
        ]) => {
          const uid = dailyData?.user?.id || "anon";
          setUserScope(uid);
          if (dailyData?.user) {
            setAcademyUser(dailyData.user);
            setProUnlocked(getUserPlanStatus(dailyData.user).canUseVisualHub);
            try {
              localStorage.setItem("roleloop_user", JSON.stringify(dailyData.user));
              window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
            } catch {
              // ignore storage errors
            }
          }

          let localIds: string[] = [];
          try {
            const raw = localStorage.getItem(`roleloop_learn_done_${uid}`);
            if (raw) {
              const parsed = JSON.parse(raw) as unknown;
              if (Array.isArray(parsed)) {
                localIds = parsed.filter((x): x is string => typeof x === "string");
              }
            }
          } catch {
            // ignore storage errors
          }
          const cloudIds = Array.isArray(toolsData?.workspace?.masteredTopicIds)
            ? toolsData!.workspace!.masteredTopicIds!
            : [];
          const merged = Array.from(new Set([...localIds, ...cloudIds]));
          setMasteredTopicIds(merged);
          // Only list AI Academy in Recent Learning once at least 1 topic + quiz is completed.
          const totalAi = ALL_AI_ACADEMY_LESSONS.length;
          const aiDone = merged.filter((id) => /^(ai-|agent|llm|rag)/i.test(id)).length;
          if (aiDone >= 1) {
            recordRecentLearning(
              {
                id: "academy:ai",
                kind: "ai_academy",
                title: "AI & Agentic AI Academy",
                subtitle: `${totalAi} visual lessons & 25 hands-on AI Labs`,
                href: "/ai-academy",
                percent: clampRealPercent(aiDone, totalAi),
                progressLabel: `${aiDone}/${totalAi} lessons`,
              },
              uid
            );
          }
        }
      )
      .finally(() => setReady(true));
  }, []);

  function handleSaveMastered(next: string[]) {
    setMasteredTopicIds(next);
    const totalAi = ALL_AI_ACADEMY_LESSONS.length;
    const aiDone = next.filter((id) => /^(ai-|agent|llm|rag)/i.test(id)).length;
    if (aiDone >= 1) {
      recordRecentLearning(
        {
          id: "academy:ai",
          kind: "ai_academy",
          title: "AI & Agentic AI Academy",
          subtitle: `${totalAi} visual lessons & 25 hands-on AI Labs`,
          href: "/ai-academy",
          percent: clampRealPercent(aiDone, totalAi),
          progressLabel: `${aiDone}/${totalAi} lessons`,
        },
        userScope
      );
    }
    try {
      localStorage.setItem(`roleloop_learn_done_${userScope}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    void fetch("/api/tools/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_state",
        patch: { masteredTopicIds: next },
      }),
    }).catch(() => {});
  }

  return (
    <AppShell
      groupName="AI & Agentic AI"
      phaseNumber={1}
      sprintNumber={1}
      currentUser={academyUser}
    >
      <AiAcademyView
        proUnlocked={proUnlocked}
        planLoaded={ready}
        masteredTopicIds={masteredTopicIds}
        onSaveMasteredTopicIds={handleSaveMastered}
      />
    </AppShell>
  );
}
