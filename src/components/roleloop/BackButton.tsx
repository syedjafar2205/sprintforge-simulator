"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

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
 * Smart back navigation button with explicit ArrowLeft icon (`<-`).
 * Uses browser history only when the previous entry came from the same RoleLoop origin;
 * otherwise navigates cleanly to `fallbackHref` so users never bounce out of the app.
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
        const hasHistory = window.history.length > 1;
        const ref = document.referrer;
        const sameOriginRef =
          Boolean(ref) && new URL(ref).origin === window.location.origin;
        const internalNav =
          window.sessionStorage.getItem("roleloop_has_navigated") === "1";
        if (hasHistory && (sameOriginRef || internalNav)) {
          router.back();
          return;
        }
      } catch {
        // Fall through to deterministic fallback route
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
