import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "video[controls]",
  "audio[controls]",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

function getVisibleFocusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      !el.hasAttribute("disabled") &&
      el.getAttribute("aria-hidden") !== "true" &&
      el.getClientRects().length > 0
  );
}

/**
 * Moves keyboard focus inside an open modal dialog, traps Tab / Shift+Tab inside it,
 * optionally closes on Escape in the capture phase, and restores focus back to the
 * triggering control when the dialog closes.
 */
export function useDialogFocusTrap(
  open: boolean,
  dialogRef: RefObject<HTMLElement | null>,
  initialFocusRef?: RefObject<HTMLElement | null>,
  onEscape?: () => void
) {
  const prevFocusedRef = useRef<HTMLElement | null>(null);
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  useEffect(() => {
    if (!open) {
      const prev = prevFocusedRef.current;
      if (prev && prev.isConnected) {
        prevFocusedRef.current = null;
        prev.focus();
      }
      return;
    }

    prevFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const container = dialogRef.current;
    if (container) {
      const target = initialFocusRef?.current ?? getVisibleFocusables(container)[0] ?? container;
      target.focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "Escape" || e.code === "Escape") && onEscapeRef.current) {
        e.preventDefault();
        e.stopPropagation();
        onEscapeRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const box = dialogRef.current;
      if (!box) return;
      const focusables = getVisibleFocusables(box);
      if (focusables.length === 0) {
        e.preventDefault();
        box.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (!active || !box.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const box = dialogRef.current;
      if (!box) return;
      const target = e.target;
      if (target instanceof Node && !box.contains(target)) {
        const focusables = getVisibleFocusables(box);
        (focusables[0] ?? box).focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("focusin", handleFocusIn, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("focusin", handleFocusIn, true);
    };
  }, [open, dialogRef, initialFocusRef]);
}
