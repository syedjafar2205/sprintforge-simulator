"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

export type PersonalAiProviderId = "groq" | "gemini" | "openrouter" | "openai";

export interface PersonalAiKeyMetaClient {
  configured: boolean;
  provider: PersonalAiProviderId | null;
  maskedHint: string | null;
  updatedAt: string | null;
}

export const AI_KEY_UPDATED_EVENT = "roleloop:ai-key-updated";
export const OPEN_AI_KEY_MODAL_EVENT = "roleloop:open-ai-key-modal";

export function dispatchOpenAiKeyModal(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_AI_KEY_MODAL_EVENT));
  }
}

const PROVIDER_OPTIONS: Array<{
  id: PersonalAiProviderId;
  label: string;
  prefix: string;
  placeholder: string;
  docsUrl: string;
  freeTag?: string;
}> = [
  {
    id: "groq",
    label: "Groq",
    prefix: "gsk_",
    placeholder: "gsk_...",
    docsUrl: "https://console.groq.com/keys",
    freeTag: "Free Tier",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    prefix: "AIza",
    placeholder: "AIza...",
    docsUrl: "https://aistudio.google.com/apikey",
    freeTag: "Free Tier",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    prefix: "sk-or-",
    placeholder: "sk-or-v1-...",
    docsUrl: "https://openrouter.ai/keys",
    freeTag: ":free Models",
  },
  {
    id: "openai",
    label: "OpenAI",
    prefix: "sk-",
    placeholder: "sk-...",
    docsUrl: "https://platform.openai.com/api-keys",
  },
];

function detectClientProvider(rawKey: string): PersonalAiProviderId | null {
  const k = rawKey.trim();
  if (k.startsWith("gsk_")) return "groq";
  if (k.startsWith("AIza")) return "gemini";
  if (k.startsWith("sk-or-")) return "openrouter";
  if (k.startsWith("sk-")) return "openai";
  return null;
}

function getProviderLabel(provider: PersonalAiProviderId | null): string {
  return PROVIDER_OPTIONS.find((p) => p.id === provider)?.label ?? "AI Provider";
}

export function PersonalAiKeyModal({
  open,
  onClose,
  isPro = false,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  isPro?: boolean;
  onChanged?: (meta: PersonalAiKeyMetaClient) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [meta, setMeta] = useState<PersonalAiKeyMetaClient>({
    configured: false,
    provider: null,
    maskedHint: null,
    updatedAt: null,
  });
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [provider, setProvider] = useState<PersonalAiProviderId>("groq");
  const [autoDetected, setAutoDetected] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState(true);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useDialogFocusTrap(open && mounted, dialogRef, closeBtnRef, onClose);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setErrorMsg(null);
    setSuccessMsg(null);
    setApiKey("");
    setShowKey(false);
    setLoadingMeta(true);
    fetch("/api/ai-key", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as PersonalAiKeyMetaClient;
      })
      .then((data) => {
        if (!active || !data) return;
        setMeta(data);
        if (data.configured && data.provider) {
          setProvider(data.provider);
          setEditing(false);
        } else {
          setEditing(true);
        }
      })
      .catch(() => {
        // non-fatal
      })
      .finally(() => {
        if (active) setLoadingMeta(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open || !mounted) return null;

  const notifyUpdated = (next: PersonalAiKeyMetaClient) => {
    setMeta(next);
    onChanged?.(next);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(AI_KEY_UPDATED_EVENT, { detail: next }));
    }
  };

  const handleKeyInput = (val: string) => {
    setApiKey(val);
    setErrorMsg(null);
    setSuccessMsg(null);
    const detected = detectClientProvider(val);
    if (detected) {
      setProvider(detected);
      setAutoDetected(true);
    } else {
      setAutoDetected(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = apiKey.trim();
    if (!trimmed || trimmed.length < 10) {
      setErrorMsg("Please paste a complete API key (at least 10 characters).");
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: trimmed,
          testKey: true,
        }),
      });
      const json = (await res.json()) as Partial<PersonalAiKeyMetaClient> & {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Could not verify your API key. Please check and try again.");
        return;
      }
      const next: PersonalAiKeyMetaClient = {
        configured: true,
        provider: json.provider ?? provider,
        maskedHint: json.maskedHint ?? "••••••",
        updatedAt: json.updatedAt ?? new Date().toISOString(),
      };
      notifyUpdated(next);
      setApiKey("");
      setEditing(false);
      setSuccessMsg(`${getProviderLabel(next.provider)} key verified and saved securely!`);
    } catch {
      setErrorMsg("Network error while verifying your API key. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/ai-key", { method: "DELETE" });
      if (!res.ok) {
        setErrorMsg("Could not remove your API key right now.");
        return;
      }
      const next: PersonalAiKeyMetaClient = {
        configured: false,
        provider: null,
        maskedHint: null,
        updatedAt: null,
      };
      notifyUpdated(next);
      setApiKey("");
      setEditing(true);
      setSuccessMsg("Personal API key removed.");
    } catch {
      setErrorMsg("Network error while removing your API key.");
    } finally {
      setRemoving(false);
    }
  };

  const selectedProviderCfg =
    PROVIDER_OPTIONS.find((p) => p.id === provider) ?? PROVIDER_OPTIONS[0];

  return createPortal(
    <div
      className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="My Personal AI API Key"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-[460px] max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-t-2xl sm:rounded-2xl border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh-lg)] text-[var(--ink)] focus:outline-none"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[var(--line-mid)] bg-[var(--canvas)] px-4 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--line-mid)] bg-[var(--accent)]/10 text-[var(--accent)]">
              <KeyRound className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold truncate">My Personal AI Key</h2>
              <p className="text-[11px] text-[var(--ink-3)] truncate">
                Bring your own free key · Encrypted with AES-256-GCM
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close AI Key modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Status badge */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              {loadingMeta ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--ink-3)]" />
              ) : meta.configured ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#12804a]" />
              ) : isPro ? (
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              ) : (
                <KeyRound className="h-4 w-4 shrink-0 text-[var(--ink-3)]" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">
                  {meta.configured
                    ? `Active · ${getProviderLabel(meta.provider)} ${meta.maskedHint ?? ""}`
                    : isPro
                      ? "Pro Hybrid Cloud Active"
                      : "Not Set · Using Built-in Guide"}
                </p>
                <p className="text-[10.5px] text-[var(--ink-3)] leading-snug">
                  {meta.configured
                    ? "Priority 1: your key powers AI Help, Tutor & Chat privately."
                    : isPro
                      ? "Add a personal key anytime to run on your own quota first."
                      : "Add a free Groq or Gemini key for live AI answers at ₹0."}
                </p>
              </div>
            </div>
            {meta.configured && !editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className="shrink-0 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
              >
                Update Key
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="rounded-xl border border-[#12804a]/40 bg-[#12804a]/10 px-3 py-2 text-xs font-semibold text-[#12804a] dark:text-emerald-300">
              {successMsg}
            </div>
          )}

          {/* Save / Update Form */}
          {editing && (
            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
                    AI Provider
                  </label>
                  {autoDetected && (
                    <span className="font-mono text-[10px] font-bold text-[#12804a]">
                      Auto-detected
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PROVIDER_OPTIONS.map((opt) => {
                    const active = provider === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setProvider(opt.id);
                          setAutoDetected(false);
                        }}
                        className={`flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--ink)]"
                            : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink-3)]"
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {opt.freeTag && (
                          <span className="shrink-0 rounded bg-[#12804a]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#12804a]">
                            {opt.freeTag}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="personal-ai-key-input"
                  className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-2)]"
                >
                  {meta.configured ? "New API Key (Replaces Current)" : "Paste API Key"}
                </label>
                <div className="relative">
                  <input
                    id="personal-ai-key-input"
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(e) => handleKeyInput(e.target.value)}
                    placeholder={selectedProviderCfg.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2.5 pr-10 font-mono text-xs text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary press flex-1 min-w-[160px] !h-10 justify-center gap-1.5 text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {meta.configured ? "Verify & Update Key" : "Verify & Save Key"}
                    </>
                  )}
                </button>
                {meta.configured && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setApiKey("");
                      setErrorMsg(null);
                    }}
                    className="btn !h-10 px-3 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

          {/* Remove button */}
          {meta.configured && (
            <div className="flex items-center justify-between gap-2 border-t border-[var(--line-mid)] pt-3">
              <span className="text-[11px] text-[var(--ink-3)]">
                Stored encrypted · never shown again in plaintext.
              </span>
              <button
                type="button"
                onClick={handleRemove}
                disabled={removing}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-700 dark:text-red-300 hover:bg-red-500/20 cursor-pointer disabled:opacity-60"
              >
                {removing ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Trash2 className="h-3 w-3" />
                )}
                Remove Key
              </button>
            </div>
          )}

          {/* 3-step free key guide */}
          <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-3 space-y-2">
            <p className="text-[11px] font-extrabold text-[var(--ink)]">
              Get a free AI key in 30 seconds:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-[var(--ink-2)] leading-relaxed">
              <li>
                Open{" "}
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[var(--accent)] underline inline-flex items-center gap-0.5"
                >
                  console.groq.com/keys
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>{" "}
                or{" "}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[var(--accent)] underline inline-flex items-center gap-0.5"
                >
                  aistudio.google.com/apikey
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
                .
              </li>
              <li>Sign in with Google and click &ldquo;Create API Key&rdquo; (₹0 free tier).</li>
              <li>Paste it above — RoleLoop verifies &amp; encrypts it strictly for your account.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
