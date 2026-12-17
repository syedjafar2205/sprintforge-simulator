"use client";

import React, { useState } from "react";
import { KeyRound, Loader2, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import type {
  WorkflowCredentialMeta,
  WorkflowProviderId,
} from "../../domain/workflows/types";
import { Button } from "../roleloop/ui";

export interface WorkflowVaultModalProps {
  open: boolean;
  onClose: () => void;
  credentials: WorkflowCredentialMeta[];
  onRefresh: () => Promise<void>;
}

const PROVIDER_OPTIONS: Array<{ id: WorkflowProviderId; label: string; placeholder: string }> = [
  { id: "flash_api", label: "Flash LLM Engine Key", placeholder: "Paste API Key..." },
  { id: "chat_v1", label: "Chat Completions (/v1) Key", placeholder: "Paste Bearer / API Key..." },
  { id: "messages_v1", label: "Messages Reasoning API Key", placeholder: "Paste API Key..." },
  { id: "local_v1", label: "Local / Custom Endpoint (/v1)", placeholder: "Optional auth token" },
  { id: "http_bearer", label: "HTTP Bearer / Webhook Secret", placeholder: "Bearer secret token" },
  {
    id: "oauth2_token",
    label: "Custom OAuth2 Access Token",
    placeholder: "Paste token or {\"accessToken\":\"...\"}",
  },
];

export function WorkflowVaultModal({
  open,
  onClose,
  credentials,
  onRefresh,
}: WorkflowVaultModalProps) {
  const [name, setName] = useState("");
  const [provider, setProvider] = useState<WorkflowProviderId>("flash_api");
  const [secretValue, setSecretValue] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (secretValue.trim().length < 4) {
      setError("Enter a valid API key (at least 4 characters).");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/workflows/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || `${provider.toUpperCase()} Key`,
          provider,
          secretValue: secretValue.trim(),
          baseUrl: baseUrl.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Could not save credential.");
        return;
      }
      setName("");
      setSecretValue("");
      setBaseUrl("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setBusy(true);
    try {
      await fetch(`/api/workflows/credentials?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Encrypted Credentials Vault"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overflow-y-auto overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--line-soft)] bg-[var(--paper-2)]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[var(--ink)]">
                Credentials Vault (BYOK)
              </h2>
              <p className="text-[11px] text-[var(--ink-3)]">
                Encrypted at rest with AES-256-GCM · Strictly isolated to your workspace
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close vault modal"
            className="btn press !h-8 !w-8 !p-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleAdd} className="space-y-3 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                  Provider Adapter
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as WorkflowProviderId)}
                  className="w-full h-9 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-xs text-[var(--ink)]"
                >
                  {PROVIDER_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                  Label
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Production AI Key"
                  className="w-full h-9 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-xs text-[var(--ink)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                API Key / Secret (never displayed again after save)
              </label>
              <input
                type="password"
                value={secretValue}
                onChange={(e) => setSecretValue(e.target.value)}
                placeholder={PROVIDER_OPTIONS.find((o) => o.id === provider)?.placeholder}
                className="w-full h-9 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-xs font-mono text-[var(--ink)]"
              />
            </div>

            {(provider === "chat_v1" || provider === "local_v1" || provider === "oauth2_token") && (
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                  Custom Base URL (optional, HTTPS)
                </label>
                <input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={
                    provider === "chat_v1"
                      ? "https://your-endpoint.example/v1 (leave blank for default)"
                      : "https://api.example.com/v1"
                  }
                  className="w-full h-9 rounded-lg border border-[var(--line-mid)] bg-[var(--field)] px-2.5 text-xs font-mono text-[var(--ink)]"
                />
              </div>
            )}

            {error && (
              <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <Button type="submit" variant="primary" size="sm" disabled={busy}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Encrypt &amp; Save Key
            </Button>
          </form>

          <div className="space-y-2">
            <h3 className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-3)]">
              Saved Workspace Credentials ({credentials.length})
            </h3>
            {credentials.length === 0 ? (
              <p className="text-xs text-[var(--ink-3)] py-3 text-center border border-dashed border-[var(--line-mid)] rounded-xl">
                No BYOK keys saved yet. Without a key, AI Agent nodes run in free sandbox preview mode.
              </p>
            ) : (
              credentials.map((cred) => (
                <div
                  key={cred.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      <span className="text-xs font-bold text-[var(--ink)] truncate">
                        {cred.name}
                      </span>
                      <span className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase text-[var(--ink-3)]">
                        {cred.provider}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[var(--ink-3)] mt-0.5">
                      {cred.maskedHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDelete(cred.id)}
                    aria-label={`Delete credential ${cred.name}`}
                    className="btn press !h-8 !px-2 text-rose-600 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
