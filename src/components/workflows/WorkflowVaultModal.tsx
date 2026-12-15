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
  { id: "google", label: "Google Gemini", placeholder: "AIzaSy..." },
  { id: "openai", label: "OpenAI / Compatible", placeholder: "sk-proj-..." },
  { id: "anthropic", label: "Anthropic Claude", placeholder: "sk-ant-..." },
  { id: "ollama", label: "Ollama / Local OpenAI-Compat", placeholder: "ollama or token" },
  { id: "http_bearer", label: "HTTP Bearer / API Key", placeholder: "Bearer secret token" },
];

export function WorkflowVaultModal({
  open,
  onClose,
  credentials,
  onRefresh,
}: WorkflowVaultModalProps) {
  const [name, setName] = useState("");
  const [provider, setProvider] = useState<WorkflowProviderId>("google");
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
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-sm p-3"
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
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-[var(--ink)] truncate">
                Encrypted Credentials Vault (BYOK)
              </h2>
              <p className="text-[11px] text-[var(--ink-3)] truncate">
                AES-256-GCM encrypted per tenant workspace · Keys never leave server
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Credentials Vault"
            className="btn press !h-8 !w-8 !p-0 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[75dvh] overflow-y-auto">
          <form onSubmit={handleAdd} className="space-y-3 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                  Provider
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as WorkflowProviderId)}
                  className="w-full h-9 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)]"
                >
                  {PROVIDER_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                  Credential Label
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Production Gemini Key"
                  className="w-full h-9 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                API Key / Secret
              </label>
              <input
                type="password"
                value={secretValue}
                onChange={(e) => setSecretValue(e.target.value)}
                placeholder={
                  PROVIDER_OPTIONS.find((p) => p.id === provider)?.placeholder ?? "Enter key..."
                }
                className="w-full h-9 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 text-xs font-mono text-[var(--ink)]"
              />
            </div>

            {(provider === "openai" || provider === "ollama") && (
              <div>
                <label className="block text-[11px] font-bold text-[var(--ink-2)] mb-1">
                  Custom Base URL (Optional)
                </label>
                <input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={
                    provider === "ollama"
                      ? "https://your-ollama-proxy.example/v1"
                      : "https://api.openai.com/v1"
                  }
                  className="w-full h-9 rounded-lg border border-[var(--line-mid)] bg-[var(--surface)] px-2.5 text-xs font-mono text-[var(--ink)]"
                />
              </div>
            )}

            {error && (
              <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <Button type="submit" variant="primary" size="sm" disabled={busy} className="w-full">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Encrypt &amp; Save Credential
            </Button>
          </form>

          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-3)] flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Saved Tenant Credentials ({credentials.length})
            </p>
            {credentials.length === 0 ? (
              <p className="text-xs text-[var(--ink-3)] rounded-lg border border-dashed border-[var(--line-mid)] p-3 text-center">
                No keys saved yet. You can still run Test Runs in free Sandbox Fallback mode or add your BYOK key above.
              </p>
            ) : (
              credentials.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--ink)] truncate">{c.name}</p>
                    <p className="font-mono text-[10.5px] text-[var(--ink-3)] truncate">
                      {c.provider} · {c.maskedHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDelete(c.id)}
                    aria-label={`Delete ${c.name}`}
                    className="btn press !h-7 !px-2 text-[11px] text-rose-600 shrink-0"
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
