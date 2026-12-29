"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { isPublicUnauthenticatedPath } from "../../domain/session-idle";
import { shouldShowVoiceTeacher } from "../../domain/voice-teacher";
import {
  AI_KEY_UPDATED_EVENT,
  type PersonalAiKeyMetaClient,
} from "./PersonalAiKeyModal";
import { SESSION_AUTH_EVENT, SESSION_INVALIDATED_EVENT } from "./SessionGuard";

const FloatingVoiceTeacher = dynamic(
  () => import("./FloatingVoiceTeacher").then((m) => m.FloatingVoiceTeacher),
  { ssr: false }
);

function readStudentHint(): { loggedIn: boolean; name?: string } {
  if (typeof window === "undefined") return { loggedIn: false };
  try {
    const raw = localStorage.getItem("roleloop_user");
    if (!raw) return { loggedIn: false };
    const parsed = JSON.parse(raw) as { name?: string };
    return { loggedIn: true, name: typeof parsed?.name === "string" ? parsed.name : undefined };
  } catch {
    return { loggedIn: false };
  }
}

/**
 * Mounted ONCE at the root layout level so Loop Guru stays connected & keeps speaking
 * uninterrupted while the student switches between /home, /learn, /playground, /workspace,
 * /flow, /challenges, /ai-academy, /ai-studio, /workflows, /tools, /templates, and /portfolio.
 * Automatically unmounts & disconnects strictly when entering /interviews, /qualifier,
 * /mock-tests, /admin, /institute, /institution, /recruiter, or logging out.
 */
export function PersistentVoiceTeacher() {
  const pathname = usePathname() || "/";
  const [student, setStudent] = useState<{ loggedIn: boolean; name?: string }>({
    loggedIn: false,
  });
  const [aiKeyMeta, setAiKeyMeta] = useState<PersonalAiKeyMetaClient | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => setStudent(readStudentHint());
    syncAuth();

    const onInvalid = () => setStudent({ loggedIn: false });
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === "roleloop_user" || ev.key === null) syncAuth();
    };
    const onKeyUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<PersonalAiKeyMetaClient>).detail;
      if (detail) setAiKeyMeta(detail);
    };
    const onDrawer = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      if (typeof detail?.open === "boolean") setDrawerOpen(detail.open);
    };
    const onKeyboard = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      if (typeof detail?.open === "boolean") setKeyboardOpen(detail.open);
    };

    window.addEventListener(SESSION_AUTH_EVENT, syncAuth);
    window.addEventListener(SESSION_INVALIDATED_EVENT, onInvalid);
    window.addEventListener("storage", onStorage);
    window.addEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdate);
    window.addEventListener("roleloop:mobile-nav-state", onDrawer);
    window.addEventListener("roleloop:mobile-keyboard-state", onKeyboard);
    return () => {
      window.removeEventListener(SESSION_AUTH_EVENT, syncAuth);
      window.removeEventListener(SESSION_INVALIDATED_EVENT, onInvalid);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(AI_KEY_UPDATED_EVENT, onKeyUpdate);
      window.removeEventListener("roleloop:mobile-nav-state", onDrawer);
      window.removeEventListener("roleloop:mobile-keyboard-state", onKeyboard);
    };
  }, []);

  const isPortfolio = pathname.startsWith("/portfolio/");
  const isBlockedPublic = !isPortfolio && isPublicUnauthenticatedPath(pathname);
  const shouldMount =
    student.loggedIn && !isBlockedPublic && shouldShowVoiceTeacher(pathname);

  if (!shouldMount) return null;

  return (
    <FloatingVoiceTeacher
      studentName={student.name}
      aiKeyMeta={aiKeyMeta ?? undefined}
      hideFloatingTrigger={drawerOpen || keyboardOpen}
    />
  );
}
