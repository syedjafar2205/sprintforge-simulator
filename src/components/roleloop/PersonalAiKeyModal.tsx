"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

export type PersonalAiProviderId =
  | "groq"
  | "gemini"
  | "openrouter"
  | "openai"
  | "nvidia"
  | "deepseek";

export interface PersonalAiKeyQuotaClient {
  remainingPct: number;
  trackingMode: "live_headers" | "observed_daily";
  status: "healthy" | "low" | "cooldown";
  requestsUsedToday: number;
  tokensUsedToday: number;
  resetLabel?: string;
  detailLabel: string;
  cooldownUntil?: number;
}

export interface PersonalAiKeyRingEntryClient {
  id: string;
  label: string;
  provider: PersonalAiProviderId;
  maskedHint: string;
  updatedAt: string;
  isPrimary: boolean;
  quota?: PersonalAiKeyQuotaClient;
}

export interface PersonalAiKeyMetaClient {
  configured: boolean;
  provider: PersonalAiProviderId | null;
  maskedHint: string | null;
  updatedAt: string | null;
  keys?: PersonalAiKeyRingEntryClient[];
}

export const AI_KEY_UPDATED_EVENT = "roleloop:ai-key-updated";
export const OPEN_AI_KEY_MODAL_EVENT = "roleloop:open-ai-key-modal";

/**
 * Shared client prefix detector. Preserves explicit DeepSeek/OpenAI selection on shared "sk-" prefix.
 */
export function detectPersonalAiProviderClient(
  raw: string,
  currentProvider?: PersonalAiProviderId
): PersonalAiProviderId | null {
  const k = raw.trim();
  if (k.startsWith("nvapi-")) return "nvidia";
  if (k.startsWith("AIza")) return "gemini";
  if (k.startsWith("gsk_")) return "groq";
  if (k.startsWith("sk-or-")) return "openrouter";
  if (k.startsWith("sk-")) {
    if (currentProvider === "deepseek" || currentProvider === "openai") {
      return currentProvider;
    }
    return null;
  }
  return null;
}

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
    id: "deepseek",
    label: "DeepSeek",
    prefix: "sk-",
    placeholder: "sk-...",
    docsUrl: "https://platform.deepseek.com/api_keys",
    freeTag: "Harness Ready",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    prefix: "AIza",
    placeholder: "AIzaSy...",
    docsUrl: "https://aistudio.google.com/apikey",
    freeTag: "250K+ TPM",
  },
  {
    id: "nvidia",
    label: "NVIDIA NIM",
    prefix: "nvapi-",
    placeholder: "nvapi-...",
    docsUrl: "https://build.nvidia.com",
    freeTag: "40 RPM Free",
  },
  {
    id: "groq",
    label: "Groq",
    prefix: "gsk_",
    placeholder: "gsk_...",
    docsUrl: "https://console.groq.com/keys",
    freeTag: "Fast Free",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    prefix: "sk-or-",
    placeholder: "sk-or-v1-...",
    docsUrl: "https://openrouter.ai/keys",
    freeTag: ":free",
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
  if (k.startsWith("nvapi-")) return "nvidia";
  if (k.startsWith("gsk_")) return "groq";
  if (k.startsWith("AIza")) return "gemini";
  if (k.startsWith("sk-or-")) return "openrouter";
  if (k.startsWith("sk-")) return "openai";
  return null;
}

function getProviderLabel(provider: PersonalAiProviderId | null): string {
  return PROVIDER_OPTIONS.find((p) => p.id === provider)?.label ?? "AI Provider";
}

function getQuotaBarColor(status?: PersonalAiKeyQuotaClient["status"]): string {
  if (status === "cooldown") return "bg-rose-500";
  if (status === "low") return "bg-amber-500";
  return "bg-emerald-500";
}

function getQuotaBadgeClass(status?: PersonalAiKeyQuotaClient["status"]): string {
  if (status === "cooldown") {
    return "border-rose-500/40 bg-rose-500/12 text-rose-700 dark:text-rose-300";
  }
  if (status === "low") {
    return "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300";
  }
  return "border-[#12804a]/35 bg-[#12804a]/10 text-[#12804a] dark:text-emerald-300";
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
    keys: [],
  });
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [provider, setProvider] = useState<PersonalAiProviderId>("gemini");
  const [autoDetected, setAutoDetected] = useState(false);
  const [keyLabel, setKeyLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyKeyAction, setBusyKeyAction] = useState<string | null>(null);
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
    setKeyLabel("");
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
          // Suggest next unconnected free provider when opening to expand the Key Ring!
          const savedSet = new Set((data.keys ?? []).map((k) => k.provider));
          const nextFree = PROVIDER_OPTIONS.find((p) => p.freeTag && !savedSet.has(p.id));
          setProvider(nextFree ? nextFree.id : data.provider);
          setEditing(!data.configured || Boolean(nextFree));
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
          ...(keyLabel.trim() ? { label: keyLabel.trim() } : {}),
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
        configured: Boolean(json.configured ?? true),
        provider: json.provider ?? provider,
        maskedHint: json.maskedHint ?? "••••••",
        updatedAt: json.updatedAt ?? new Date().toISOString(),
        keys: json.keys ?? meta.keys ?? [],
      };
      notifyUpdated(next);
      setApiKey("");
      setKeyLabel("");
      setEditing(false);
      setSuccessMsg(`${keyLabel.trim() || getProviderLabel(provider)} key verified and added to your Key Ring!`);
    } catch {
      setErrorMsg("Network error while verifying your API key. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleSetPrimary = async (entry: PersonalAiKeyRingEntryClient) => {
    setBusyKeyAction(`primary:${entry.id}`);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/ai-key", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentialId: entry.id,
          preferredProvider: entry.provider,
        }),
      });
      const json = (await res.json()) as Partial<PersonalAiKeyMetaClient> & {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Could not switch primary key.");
        return;
      }
      notifyUpdated({
        configured: Boolean(json.configured),
        provider: json.provider ?? entry.provider,
        maskedHint: json.maskedHint ?? null,
        updatedAt: json.updatedAt ?? null,
        keys: json.keys ?? [],
      });
      setSuccessMsg(`${entry.label || getProviderLabel(entry.provider)} set as your Primary AI key.`);
    } catch {
      setErrorMsg("Network error while updating primary key.");
    } finally {
      setBusyKeyAction(null);
    }
  };

  const handleTestKey = async (entry: PersonalAiKeyRingEntryClient) => {
    setBusyKeyAction(`test:${entry.id}`);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/ai-key", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_key",
          credentialId: entry.id,
        }),
      });
      const json = (await res.json()) as Partial<PersonalAiKeyMetaClient> & {
        ok?: boolean;
        error?: string;
      };
      if (json.keys) {
        notifyUpdated({
          configured: Boolean(json.configured),
          provider: json.provider ?? null,
          maskedHint: json.maskedHint ?? null,
          updatedAt: json.updatedAt ?? null,
          keys: json.keys,
        });
      }
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || `Verification failed for ${entry.label}.`);
        return;
      }
      setSuccessMsg(`${entry.label} is live and healthy!`);
    } catch {
      setErrorMsg("Network error while testing this key.");
    } finally {
      setBusyKeyAction(null);
    }
  };

  const handleRemoveKey = async (entry?: PersonalAiKeyRingEntryClient) => {
    setBusyKeyAction(entry ? `del:${entry.id}` : "del:all");
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const url = entry
        ? entry.id && !entry.id.startsWith("legacy-")
          ? `/api/ai-key?id=${encodeURIComponent(entry.id)}`
          : `/api/ai-key?provider=${encodeURIComponent(entry.provider)}`
        : "/api/ai-key";
      const res = await fetch(url, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as Partial<PersonalAiKeyMetaClient>;
      if (!res.ok) {
        setErrorMsg("Could not remove your API key right now.");
        return;
      }
      const next: PersonalAiKeyMetaClient = {
        configured: Boolean(json.configured),
        provider: json.provider ?? null,
        maskedHint: json.maskedHint ?? null,
        updatedAt: json.updatedAt ?? null,
        keys: json.keys ?? [],
      };
      notifyUpdated(next);
      setApiKey("");
      if (!next.configured) setEditing(true);
      setSuccessMsg(
        entry
          ? `${entry.label || getProviderLabel(entry.provider)} removed from your Key Ring.`
          : "All personal API keys removed."
      );
    } catch {
      setErrorMsg("Network error while removing your API key.");
    } finally {
      setBusyKeyAction(null);
    }
  };

  const selectedProviderCfg =
    PROVIDER_OPTIONS.find((p) => p.id === provider) ?? PROVIDER_OPTIONS[0];
  const savedKeys: PersonalAiKeyRingEntryClient[] =
    meta.keys && meta.keys.length > 0
      ? meta.keys
      : meta.configured && meta.provider
        ? [
            {
              id: `legacy-${meta.provider}`,
              label: getProviderLabel(meta.provider),
              provider: meta.provider,
              maskedHint: meta.maskedHint ?? "••••••",
              updatedAt: meta.updatedAt ?? "",
              isPrimary: true,
            },
          ]
        : [];

  return createPortal(
    <div
      className="fixed inset-0 z-[125] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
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
        className="w-full max-w-[490px] max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-t-2xl sm:rounded-2xl border-2 border-[var(--ink)] bg-[var(--canvas)] shadow-[var(--sh-lg)] text-[var(--ink)] focus:outline-none"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[var(--line-mid)] bg-[var(--canvas)] px-4 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--line-mid)] bg-[var(--accent)]/10 text-[var(--accent)]">
              <KeyRound className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold truncate">My Personal AI Key Ring</h2>
              <p className="text-[11px] text-[var(--ink-3)] truncate">
                Auto-failover across your free keys · AES-256-GCM encrypted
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
          {/* Status summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              {loadingMeta ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--ink-3)]" />
              ) : savedKeys.length > 0 ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
              ) : isPro ? (
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              ) : (
                <KeyRound className="h-4 w-4 shrink-0 text-[var(--ink-3)]" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">
                  {savedKeys.length > 0
                    ? `${savedKeys.length} Key${savedKeys.length > 1 ? "s" : ""} Active · Auto-Failover Enabled`
                    : isPro
                      ? "No Personal Key (Add to Unlock AI Studio)"
                      : "Not Set · Add Free Keys Below"}
                </p>
                <p className="text-[10.5px] text-[var(--ink-3)] leading-snug">
                  {savedKeys.length > 1
                    ? "If your primary key hits 429 or times out, Studio automatically switches to your next key."
                    : "Save 2–3 free keys (Gemini + NVIDIA NIM + Groq) for uninterrupted coding."}
                </p>
              </div>
            </div>
            {!editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className="shrink-0 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
              >
                + Add / Update
              </button>
            )}
          </div>

          {/* Connected Key Ring list */}
          {savedKeys.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
                Your Key Ring ({savedKeys.length}/10 · Auto-Failover Order)
              </p>
              {savedKeys.map((entry) => {
                const quota = entry.quota;
                const pct = quota ? Math.max(0, Math.min(100, quota.remainingPct)) : 100;
                const qStatus = quota?.status ?? "healthy";
                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border px-3 py-2.5 space-y-2 ${
                      entry.isPrimary
                        ? qStatus === "cooldown"
                          ? "border-rose-500/45 bg-rose-500/8"
                          : qStatus === "low"
                            ? "border-amber-500/45 bg-amber-500/8"
                            : "border-[#12804a]/45 bg-[#12804a]/8"
                        : "border-[var(--line-mid)] bg-[var(--surface)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-extrabold truncate">
                            {entry.label || getProviderLabel(entry.provider)}
                          </span>
                          <span className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[var(--ink-3)]">
                            {getProviderLabel(entry.provider)}
                          </span>
                          {entry.isPrimary && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#12804a]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#12804a] dark:text-emerald-300">
                              <Star className="h-2.5 w-2.5 fill-current" />
                              Primary
                            </span>
                          )}
                          {quota && (
                            <span
                              className={`inline-flex items-center rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-bold ${getQuotaBadgeClass(
                                qStatus
                              )}`}
                            >
                              {qStatus === "cooldown"
                                ? "Cooldown · 0%"
                                : quota.trackingMode === "live_headers"
                                  ? `${pct}% left`
                                  : `~${pct}% left`}
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[10px] text-[var(--ink-3)] truncate mt-0.5">
                          {entry.maskedHint}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {!entry.isPrimary && (
                          <button
                            type="button"
                            disabled={busyKeyAction !== null}
                            onClick={() => void handleSetPrimary(entry)}
                            className="rounded-md border border-[var(--line-mid)] bg-[var(--canvas)] px-2 py-1 text-[10px] font-bold text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer disabled:opacity-50"
                          >
                            {busyKeyAction === `primary:${entry.id}` ? "..." : "Primary"}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyKeyAction !== null}
                          onClick={() => void handleTestKey(entry)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--line-mid)] bg-[var(--canvas)] px-2 py-1 text-[10px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer disabled:opacity-50"
                        >
                          {busyKeyAction === `test:${entry.id}` ? (
                            <Loader2 className="h-2.5 w-2.5 animate-spin" />
                          ) : (
                            <Activity className="h-2.5 w-2.5" />
                          )}
                          Test
                        </button>
                        <button
                          type="button"
                          disabled={busyKeyAction !== null}
                          onClick={() => void handleRemoveKey(entry)}
                          aria-label={`Remove ${entry.label || getProviderLabel(entry.provider)}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-500/20 cursor-pointer disabled:opacity-50"
                        >
                          {busyKeyAction === `del:${entry.id}` ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Trash2 className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Live / Observed % Left Quota Bar */}
                    {quota && (
                      <div className="space-y-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
                          <div
                            className={`h-full rounded-full transition-[width] duration-300 ${getQuotaBarColor(
                              qStatus
                            )}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[9.5px] text-[var(--ink-3)]">
                          <span className="truncate">{quota.detailLabel}</span>
                          {quota.resetLabel && (
                            <span className="shrink-0 font-mono">{quota.resetLabel}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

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

          {/* Add / Update Form */}
          {editing && (
            <form onSubmit={handleSave} className="space-y-3 border-t border-[var(--line-mid)] pt-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-2)]">
                    Select Provider to Add / Replace
                  </label>
                  {autoDetected && (
                    <span className="font-mono text-[10px] font-bold text-[var(--success)]">
                      Auto-detected
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {PROVIDER_OPTIONS.map((opt) => {
                    const active = provider === opt.id;
                    const connected = savedKeys.some((k) => k.provider === opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setProvider(opt.id);
                          setAutoDetected(false);
                        }}
                        className={`flex min-w-0 items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-left text-[11.5px] font-bold transition-colors cursor-pointer ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--ink)]"
                            : "border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink-3)]"
                        }`}
                      >
                        <span className="truncate">
                          {opt.label}
                          {connected ? " ✓" : ""}
                        </span>
                        {opt.freeTag && (
                          <span className="shrink-0 rounded bg-[var(--success)]/15 px-1 py-0.5 font-mono text-[8.5px] font-bold text-[var(--success)]">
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
                  htmlFor="personal-ai-key-label"
                  className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-2)]"
                >
                  Key Label <span className="font-normal normal-case text-[var(--ink-3)]">(optional — e.g. Gemini #2 Backup)</span>
                </label>
                <input
                  id="personal-ai-key-label"
                  type="text"
                  maxLength={40}
                  value={keyLabel}
                  onChange={(e) => setKeyLabel(e.target.value)}
                  placeholder={`${selectedProviderCfg.label} Backup`}
                  className="w-full rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="personal-ai-key-input"
                  className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-2)]"
                >
                  Paste {selectedProviderCfg.label} API Key
                </label>
                <p className="text-[10px] text-[var(--ink-3)]">
                  Save multiple distinct keys even from the same provider (e.g. 2–3 free Gemini keys) for automatic failover.
                </p>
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
                      Verify &amp; Save to Key Ring
                    </>
                  )}
                </button>
                {savedKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setApiKey("");
                      setErrorMsg(null);
                    }}
                    className="btn !h-10 px-3 text-xs font-bold cursor-pointer"
                  >
                    Done
                  </button>
                )}
              </div>
            </form>
          )}

          {/* Clear all button */}
          {savedKeys.length > 1 && (
            <div className="flex items-center justify-between gap-2 border-t border-[var(--line-mid)] pt-3">
              <span className="text-[10.5px] text-[var(--ink-3)]">
                Stored encrypted · never shown in plaintext.
              </span>
              <button
                type="button"
                onClick={() => void handleRemoveKey()}
                disabled={busyKeyAction !== null}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[10.5px] font-bold text-red-700 dark:text-red-300 hover:bg-red-500/20 cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="h-3 w-3" />
                Clear All Keys
              </button>
            </div>
          )}

          {/* Free key guide */}
          <div className="rounded-xl border border-[var(--line-mid)] bg-[var(--surface)] p-3 space-y-1.5">
            <p className="text-[11px] font-extrabold text-[var(--ink)]">
              Best Free Key Ring (₹0, 30 sec each):
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--ink-2)]">
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[var(--accent)] underline inline-flex items-center gap-0.5"
              >
                Gemini (AIza...) <ExternalLink className="h-2.5 w-2.5" />
              </a>
              <a
                href="https://build.nvidia.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[var(--accent)] underline inline-flex items-center gap-0.5"
              >
                NVIDIA NIM (nvapi-...) <ExternalLink className="h-2.5 w-2.5" />
              </a>
              <a
                href="https://console.groq.com/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[var(--accent)] underline inline-flex items-center gap-0.5"
              >
                Groq (gsk_...) <ExternalLink className="h-2.5 w-2.5" />
              </a>
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[var(--accent)] underline inline-flex items-center gap-0.5"
              >
                OpenRouter (:free) <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
