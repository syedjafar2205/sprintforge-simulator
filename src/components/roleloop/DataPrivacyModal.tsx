"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { clearAllClientSessionData } from "@/lib/client-logout-cleanup";
import { HoldToConfirmButton } from "../ui/HoldToConfirmButton";
import { triggerParticleBurst } from "../ui/ParticleBurst";
import { SESSION_AUTH_EVENT } from "./SessionGuard";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

export function DataPrivacyModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [shakeKey, setShakeKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setConfirmText("");
    setStatusMsg(null);
    setErrorMsg(null);
  }, [open]);

  useDialogFocusTrap(open && mounted, dialogRef, undefined, onClose);

  if (!open || !mounted) return null;

  const isConfirmReady = confirmText.trim().toUpperCase() === "DELETE";

  async function handleDownloadData() {
    if (downloading) return;
    setDownloading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/account/export", { cache: "no-store" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setErrorMsg(data?.error ?? "Could not export your data right now. Please try again.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "roleloop-my-data.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMsg("Your data export (roleloop-my-data.json) has been downloaded.");
    } catch {
      setErrorMsg("Network error while exporting your data. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  async function executeAccountDeletion(burstAnchor?: HTMLElement | null) {
    if (deleting) return;
    if (!isConfirmReady) {
      setShakeKey((k) => k + 1);
      setErrorMsg('Please type "DELETE" in the box below to confirm.');
      return;
    }
    triggerParticleBurst(burstAnchor, { count: 10 });
    setDeleting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: confirmText.trim().toUpperCase() }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        deleted?: boolean;
        message?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.deleted) {
        setErrorMsg(data?.error ?? "Could not delete your account. Please try again.");
        setDeleting(false);
        return;
      }
      setStatusMsg(data.message ?? "Your account and personal data have been deleted.");
      clearAllClientSessionData();
      window.dispatchEvent(new Event(SESSION_AUTH_EVENT));
      window.location.href = "/?deleted=1";
    } catch {
      setErrorMsg("Network error while deleting your account. Please try again.");
      setDeleting(false);
    }
  }

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Privacy & Data Controls"
      className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className="w-full max-w-[460px] max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-t-2xl sm:rounded-2xl border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh-lg)] text-[var(--ink)]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[var(--line-mid)] bg-[var(--canvas)] px-4 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--line-mid)] bg-[var(--accent)]/10 text-[var(--accent)]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold truncate">Privacy &amp; Data</h2>
              <p className="text-[11px] text-[var(--ink-3)] truncate">
                Download a copy or permanently delete your account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            aria-label="Close Privacy and Data modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#12804a]/40 bg-[#12804a]/10 px-3 py-2 text-xs font-semibold text-[#12804a] dark:text-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Export Data */}
          <section className="rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] p-3.5 space-y-2.5">
            <div className="space-y-0.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink)]">
                Export Your Data
              </h3>
              <p className="text-[11.5px] leading-relaxed text-[var(--ink-2)]">
                Download your profile, plan status, masked AI key metadata, and workspace progress summary as JSON. Passwords and raw API keys are never included.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleDownloadData()}
              disabled={downloading || deleting}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--ink)] bg-[var(--surface)] hover:bg-[var(--paper)] px-3 py-2 text-xs font-extrabold text-[var(--ink)] transition-colors cursor-pointer disabled:opacity-60"
            >
              {downloading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparing Download...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 text-[var(--accent)]" />
                  Download My Data (JSON)
                </>
              )}
            </button>
          </section>

          {/* Delete Account */}
          <section className="rounded-xl border border-red-500/35 bg-red-500/[0.05] p-3.5 space-y-2.5">
            <div className="space-y-0.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-red-700 dark:text-red-300 flex items-center gap-1.5">
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                Delete My Account &amp; Data
              </h3>
              <p className="text-[11.5px] leading-relaxed text-[var(--ink-2)]">
                Permanently removes your RoleLoop student profile, saved progress, and personal AI key. This action cannot be undone.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isConfirmReady) {
                  setShakeKey((k) => k + 1);
                  setErrorMsg('Please type "DELETE" in the box below to confirm.');
                }
              }}
              className="space-y-2.5"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="delete-account-confirm"
                    className="block text-[11px] font-bold text-[var(--ink-2)]"
                  >
                    Type <span className="font-mono font-black text-red-700 dark:text-red-300">DELETE</span> to confirm
                  </label>
                  <span
                    className={`font-mono text-[10.5px] font-semibold tabular-nums transition-colors duration-150 ${
                      isConfirmReady
                        ? "text-[var(--success)]"
                        : "text-[var(--ink-3)]"
                    }`}
                  >
                    {Math.min(6, confirmText.trim().length)}/6
                  </span>
                </div>
                <div
                  key={shakeKey}
                  className={shakeKey > 0 ? "rl-input-shake" : undefined}
                >
                  <input
                    id="delete-account-confirm"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={confirmText}
                    onChange={(e) => {
                      setConfirmText(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="DELETE"
                    disabled={deleting}
                    aria-invalid={confirmText.length > 0 && !isConfirmReady ? true : undefined}
                    className={`w-full h-10 rounded-xl border bg-[var(--surface)] px-3 text-xs font-mono font-bold text-[var(--ink)] placeholder:text-[var(--ink-3)] transition-[border-color] duration-150 focus:outline-none disabled:opacity-60 ${
                      isConfirmReady
                        ? "border-[var(--success)] focus:border-[var(--success)]"
                        : "border-[var(--line-mid)] focus:border-red-500"
                    }`}
                  />
                </div>
                <p
                  aria-live="polite"
                  className={`rl-field-msg text-[11px] font-medium ${
                    isConfirmReady
                      ? "text-[var(--success)]"
                      : "text-[var(--ink-3)]"
                  }`}
                >
                  {isConfirmReady
                    ? "Ready — hold the button below for 1.5s to permanently delete."
                    : "Match DELETE (case-insensitive) to unlock the hold button."}
                </p>
              </div>

              <HoldToConfirmButton
                label="Hold to Delete Account"
                holdingLabel="Keep holding to delete…"
                doneLabel="Deleting Account…"
                holdMs={1500}
                disabled={!isConfirmReady || deleting}
                icon={<Trash2 className="h-4 w-4 shrink-0" />}
                onConfirm={(el) => void executeAccountDeletion(el)}
              />
            </form>
          </section>

          {/* Policy Links */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border-t border-[var(--line-soft)] pt-3 text-[11px] font-bold text-[var(--ink-2)]">
            <Link href="/privacy" onClick={onClose} className="hover:text-[var(--accent)] underline">
              Privacy Policy
            </Link>
            <Link href="/cookies" onClick={onClose} className="hover:text-[var(--accent)] underline">
              Cookies
            </Link>
            <Link href="/refund" onClick={onClose} className="hover:text-[var(--accent)] underline">
              Refund Policy
            </Link>
            <Link href="/terms" onClick={onClose} className="hover:text-[var(--accent)] underline">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
