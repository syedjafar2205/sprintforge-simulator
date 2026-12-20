"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  AI_KEY_UPDATED_EVENT,
  type PersonalAiKeyMetaClient,
  type PersonalAiProviderId,
} from "../roleloop/PersonalAiKeyModal";

interface GateProviderOption {
  id: PersonalAiProviderId;
  label: string;
  shortLabel: string;
  badge: string;
  prefix: string;
  placeholder: string;
  docsUrl: string;
  modelSummary: string;
  steps: string[];
  tip: string;
}

const GATE_PROVIDERS: GateProviderOption[] = [
  {
    id: "gemini",
    label: "Google Gemini",
    shortLabel: "Gemini",
    badge: "Recommended · Free Tier",
    prefix: "AIza",
    placeholder: "AIzaSy...",
    docsUrl: "https://aistudio.google.com/apikey",
    modelSummary: "Gemini 3.8 Flash · Best accuracy for architecture & SQL",
    steps: [
      "Click Open Google AI Studio below and sign in with your Google account.",
      "Click Create API key (choose any project or create a new one).",
      "Copy the full key starting with AIza (no spaces).",
      "Paste it into the box on the left and click Verify & Unlock AI Studio.",
    ],
    tip: "Free tier needs no credit card and delivers the highest accuracy for end-to-end schemas, diagrams, and code.",
  },
  {
    id: "groq",
    label: "Groq",
    shortLabel: "Groq",
    badge: "Fastest Free",
    prefix: "gsk_",
    placeholder: "gsk_...",
    docsUrl: "https://console.groq.com/keys",
    modelSummary: "OpenAI GPT-OSS 120B (via Groq) · Ultra-fast streaming",
    steps: [
      "Click Open Groq Console below and sign in for free (no card required).",
      "Click Create API Key and name it RoleLoop.",
      "Copy the full key starting with gsk_ right away (shown once).",
      "Paste it into the box on the left and click Verify & Unlock AI Studio.",
    ],
    tip: "Ideal when you want instant token-by-token streaming on 70B reasoning models.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    shortLabel: "OpenRouter",
    badge: ":free Models",
    prefix: "sk-or-",
    placeholder: "sk-or-v1-...",
    docsUrl: "https://openrouter.ai/keys",
    modelSummary: "OpenRouter Free Auto-Router & Gemma 3 27B :free",
    steps: [
      "Click Open OpenRouter Keys below and sign in to your account.",
      "Click Create Key and give it a name like RoleLoop Studio.",
      "Copy the full key starting with sk-or-.",
      "Paste it into the box on the left and click Verify & Unlock AI Studio.",
    ],
    tip: "Uses OpenRouter's free 70B and 27B open-weights models without spending balance.",
  },
  {
    id: "openai",
    label: "OpenAI",
    shortLabel: "OpenAI",
    badge: "Paid Key",
    prefix: "sk-",
    placeholder: "sk-proj-...",
    docsUrl: "https://platform.openai.com/api-keys",
    modelSummary: "GPT-4.1 mini / GPT-4o mini · Reliable structured outputs",
    steps: [
      "Click Open OpenAI Platform below and sign in to your account.",
      "Click Create new secret key (requires API billing balance).",
      "Copy the full key starting with sk-.",
      "Paste it into the box on the left and click Verify & Unlock AI Studio.",
    ],
    tip: "Note: OpenAI API requires active API credits (separate from ChatGPT Plus).",
  },
];

function detectProviderByPrefix(raw: string): PersonalAiProviderId | null {
  const k = raw.trim();
  if (k.startsWith("AIza")) return "gemini";
  if (k.startsWith("gsk_")) return "groq";
  if (k.startsWith("sk-or-")) return "openrouter";
  if (k.startsWith("sk-")) return "openai";
  return null;
}

export function AiStudioKeyGate({
  initialError,
  onUnlocked,
}: {
  initialError?: string | null;
  onUnlocked: (meta: PersonalAiKeyMetaClient) => void;
}) {
  const [provider, setProvider] = useState<PersonalAiProviderId>("gemini");
  const [autoDetected, setAutoDetected] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError ?? null);

  const activeProvider =
    GATE_PROVIDERS.find((p) => p.id === provider) ?? GATE_PROVIDERS[0];

  const handleKeyInputChange = (val: string) => {
    setApiKey(val);
    setErrorMsg(null);
    const detected = detectProviderByPrefix(val);
    if (detected && detected !== provider) {
      setProvider(detected);
      setAutoDetected(true);
    } else if (!val.trim()) {
      setAutoDetected(false);
    }
  };

  const handleVerifyAndUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = apiKey.trim();
    if (trimmed.length < 10 || /\s/.test(trimmed)) {
      setErrorMsg(
        `Please paste a complete ${activeProvider.label} API key (starts with ${activeProvider.prefix}, no spaces).`
      );
      return;
    }

    setVerifying(true);
    setErrorMsg(null);
    try {
      // Strictly verify the key live against the official provider BEFORE saving or unlocking Studio.
      const res = await fetch("/api/ai-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: trimmed,
          testKey: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        configured?: boolean;
        provider?: PersonalAiProviderId | null;
        maskedHint?: string | null;
        updatedAt?: string | null;
      };

      if (!res.ok || !json.ok || !json.configured) {
        setErrorMsg(
          json.error ||
            "Invalid API key. AI Studio remains locked until a valid key is verified."
        );
        return;
      }

      const nextMeta: PersonalAiKeyMetaClient = {
        configured: true,
        provider: json.provider ?? provider,
        maskedHint: json.maskedHint ?? null,
        updatedAt: json.updatedAt ?? new Date().toISOString(),
      };
      setApiKey("");
      window.dispatchEvent(
        new CustomEvent<PersonalAiKeyMetaClient>(AI_KEY_UPDATED_EVENT, {
          detail: nextMeta,
        })
      );
      onUnlocked(nextMeta);
    } catch {
      setErrorMsg(
        "Could not reach the verification server. Check your connection and try again."
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-64px)] w-full min-w-0 max-w-full overflow-x-hidden bg-[var(--paper-2)] px-3 py-5 pb-[88px] sm:px-6 sm:py-8 lg:pb-8">
      <div className="mx-auto w-full max-w-5xl">
        {/* Top Locked Hero Banner */}
        <div className="mb-5 text-center sm:mb-7">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink)] bg-[var(--surface)] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink)] shadow-[var(--sh-xs)]">
            <Lock className="h-3 w-3 text-[var(--accent)]" />
            Personal API Key Required · Zero Shared Keys
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-[var(--ink)] sm:text-3xl">
            Unlock RoleLoop AI Studio
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-xs leading-relaxed text-[var(--ink-2)] sm:text-sm">
            AI Studio runs exclusively on your own verified API key — RoleLoop does not provide
            free or shared server keys here. Connect a valid key below to open the full
            architecture, database, API, and starter-code workspace.
          </p>
        </div>

        {/* Two-Column Setup & Guide Card */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Provider Picker & Verify Form */}
          <section
            aria-label="Connect personal API key"
            className="min-w-0 rounded-2xl border-2 border-[var(--ink)] bg-[var(--surface)] p-4 shadow-[var(--sh-md)] sm:p-6 lg:col-span-7"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--ink)] bg-[var(--accent)]/10 text-[var(--accent)]">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-black text-[var(--ink)]">
                    Step 1 — Add & Verify Your Key
                  </h2>
                  <p className="truncate text-[11px] text-[var(--ink-3)]">
                    Invalid keys cannot open AI Studio
                  </p>
                </div>
              </div>
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            </div>

            {/* Provider Picker */}
            <div className="mt-4">
              <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                Choose Provider
              </p>
              <div className="grid grid-cols-2 gap-2">
                {GATE_PROVIDERS.map((p) => {
                  const active = provider === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setProvider(p.id);
                        setAutoDetected(false);
                        setErrorMsg(null);
                      }}
                      className={`min-w-0 rounded-xl border-2 p-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)]/10"
                          : "border-[var(--line-soft)] bg-[var(--paper)] hover:border-[var(--line-mid)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-black text-[var(--ink)]">
                          {p.shortLabel}
                        </span>
                        <span className="shrink-0 font-mono text-[9px] font-bold text-[var(--ink-3)]">
                          {p.prefix}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] font-bold text-[var(--accent)]">
                        {p.badge}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Key Input Form */}
            <form onSubmit={handleVerifyAndUnlock} className="mt-4 space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="ai-studio-gate-key"
                    className="text-xs font-bold text-[var(--ink)]"
                  >
                    {activeProvider.label} API Key
                  </label>
                  {autoDetected && (
                    <span className="rounded-full border border-emerald-600/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300">
                      Auto-detected: {activeProvider.shortLabel}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="ai-studio-gate-key"
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(e) => handleKeyInputChange(e.target.value)}
                    placeholder={`Paste your ${activeProvider.label} key (${activeProvider.placeholder})`}
                    autoComplete="off"
                    spellCheck={false}
                    className="h-11 w-full rounded-xl border-2 border-[var(--line-mid)] bg-[var(--paper)] pl-3 pr-10 font-mono text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                    className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--paper-2)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[10.5px] text-[var(--ink-3)]">
                  Model engine: <span className="font-semibold text-[var(--ink-2)]">{activeProvider.modelSummary}</span>
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-500/45 bg-red-500/10 px-3 py-2.5 text-xs font-medium text-red-800 dark:text-red-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                  <span className="min-w-0 break-words">{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={verifying || !apiKey.trim()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-[var(--ink)] bg-[var(--ink)] px-4 text-xs font-black text-[var(--surface)] shadow-[var(--sh-sm)] transition-opacity hover:opacity-95 disabled:opacity-45 cursor-pointer"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying key with {activeProvider.shortLabel}...
                  </>
                ) : (
                  <>
                    Verify & Unlock AI Studio
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Security Guarantee Footer */}
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#12804a]/30 bg-[#12804a]/8 p-3 text-[11px] text-[var(--ink-2)]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#12804a] dark:text-emerald-400" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-bold text-[var(--ink)]">
                  Encrypted & Strictly Private to Your Account
                </p>
                <p>
                  Keys are verified live, encrypted with AES-256-GCM at rest, never shown again
                  in plaintext, never shared with other students, and you can replace or delete
                  your key anytime inside AI Studio.
                </p>
              </div>
            </div>
          </section>

          {/* Right: Complete Step-by-Step Guide to Get & Add the Key */}
          <aside
            aria-label="How to get a free API key"
            className="min-w-0 rounded-2xl border-2 border-[var(--line-mid)] bg-[var(--paper)] p-4 sm:p-6 lg:col-span-5"
          >
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[var(--accent)]">
              30-Second Setup Guide
            </span>
            <h2 className="mt-2 text-sm font-black text-[var(--ink)]">
              How to get your {activeProvider.label} key
            </h2>
            <p className="mt-1 text-[11.5px] text-[var(--ink-2)]">{activeProvider.tip}</p>

            <ol className="mt-4 space-y-2.5">
              {activeProvider.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] p-2.5 text-xs text-[var(--ink-2)]"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] font-mono text-[10px] font-black text-[var(--surface)]">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1 break-words leading-snug">{step}</span>
                </li>
              ))}
            </ol>

            <a
              href={activeProvider.docsUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--accent)] bg-[var(--accent)]/10 px-3 text-xs font-black text-[var(--accent)] hover:bg-[var(--accent)]/20 no-underline"
            >
              Open {activeProvider.label} Key Page
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            {/* Quick comparison for beginners */}
            <div className="mt-4 border-t border-[var(--line-soft)] pt-3">
              <p className="mb-2 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[var(--ink-3)]">
                Quick Free Key Links
              </p>
              <div className="space-y-1.5 text-[11px]">
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center justify-between rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] px-2.5 py-2 hover:border-[var(--accent)] no-underline"
                >
                  <span className="flex items-center gap-1.5 font-bold text-[var(--ink)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Google AI Studio (Best Accuracy)
                  </span>
                  <span className="font-mono text-[10px] text-[var(--ink-3)]">AIza... ↗</span>
                </a>
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center justify-between rounded-lg border border-[var(--line-soft)] bg-[var(--surface)] px-2.5 py-2 hover:border-[var(--accent)] no-underline"
                >
                  <span className="flex items-center gap-1.5 font-bold text-[var(--ink)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Groq Console (Fastest Free)
                  </span>
                  <span className="font-mono text-[10px] text-[var(--ink-3)]">gsk_... ↗</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
