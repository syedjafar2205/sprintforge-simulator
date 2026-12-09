"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

const NAV_STACK_KEY = "roleloop_nav_stack";
const NAV_POPPING_KEY = "roleloop_nav_popping";
const MAX_STACK_LENGTH = 24;

function readStack(): string[] {
  try {
    const raw = window.sessionStorage.getItem(NAV_STACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string" && x.startsWith("/"))
      : [];
  } catch {
    return [];
  }
}

function writeStack(stack: string[]) {
  try {
    window.sessionStorage.setItem(
      NAV_STACK_KEY,
      JSON.stringify(stack.slice(-MAX_STACK_LENGTH))
    );
  } catch {
    // ignore storage quota failures
  }
}

/**
 * Mounted once inside the root ScreenLoaderProvider so EVERY Next.js route visit
 * (sidebar, cards, links, tabs, buttons) records the exact ordered screen trail.
 */
export function RouteHistoryTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      try {
        const dest = `${window.location.pathname || "/"}${window.location.search || ""}`;
        const stack = readStack();
        const existingIdx = stack.lastIndexOf(dest);
        if (existingIdx >= 0) {
          writeStack(stack.slice(0, existingIdx + 1));
        }
        window.sessionStorage.setItem(NAV_POPPING_KEY, "1");
      } catch {
        // ignore storage failures
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !pathname) return;
    const qs = searchParams?.toString() ?? "";
    const fullUrl = qs ? `${pathname}?${qs}` : pathname;

    try {
      if (window.sessionStorage.getItem(NAV_POPPING_KEY) === "1") {
        window.sessionStorage.removeItem(NAV_POPPING_KEY);
        window.sessionStorage.setItem("roleloop_has_navigated", "1");
        return;
      }
      const stack = readStack();
      const last = stack[stack.length - 1];
      if (last !== fullUrl) {
        writeStack([...stack, fullUrl]);
      }
      if (stack.length > 0) {
        window.sessionStorage.setItem("roleloop_has_navigated", "1");
      }
    } catch {
      // ignore storage failures
    }
  }, [pathname, searchParams]);

  return null;
}

export interface BackButtonProps {
  fallbackHref?: string;
  label?: string;
  variant?: "default" | "primary";
  preferFallback?: boolean;
  hideLabelOnMobile?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Deterministic Back button wired to RoleLoop's global in-app route stack:
 * always returns cleanly to the exact previous distinct screen visited inside
 * the app, falling back to `fallbackHref` on direct entry or shallow stacks.
 */
export function BackButton({
  fallbackHref = "/",
  label = "Back",
  variant = "default",
  preferFallback = false,
  hideLabelOnMobile = false,
  className = "",
  ariaLabel,
}: BackButtonProps) {
  const router = useRouter();

  function handleBack() {
    if (!preferFallback && typeof window !== "undefined") {
      try {
        const currentPathname = window.location.pathname || "/";
        const currentFull = `${currentPathname}${window.location.search || ""}`;
        const stack = readStack();
        const trimmed = [...stack];
        while (trimmed.length > 0 && trimmed[trimmed.length - 1] === currentFull) {
          trimmed.pop();
        }
        let target = trimmed.pop();
        while (
          target &&
          (target === currentFull ||
            (trimmed.length > 0 && target.split("?")[0] === currentPathname))
        ) {
          target = trimmed.pop();
        }
        if (target && target !== currentFull && target.split("?")[0] !== currentPathname) {
          writeStack([...trimmed, target]);
          window.sessionStorage.setItem(NAV_POPPING_KEY, "1");
          router.push(target);
          return;
        }
      } catch {
        // Fall through to deterministic fallback route
      }
    }
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(NAV_POPPING_KEY, "1");
      } catch {
        // ignore storage errors
      }
    }
    router.push(fallbackHref);
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={ariaLabel ?? label}
      title={label}
      className={`btn press ${
        variant === "primary" ? "btn-primary" : ""
      } !h-8 sm:!h-9 !px-2 sm:!px-2.5 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 ${className}`}
    >
      <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className={hideLabelOnMobile ? "hidden sm:inline" : ""}>{label}</span>
    </button>
  );
}
