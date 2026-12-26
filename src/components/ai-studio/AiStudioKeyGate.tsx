"use client";

import React, { useEffect, useState } from "react";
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
  X,
} from "lucide-react";
import {
  AI_KEY_UPDATED_EVENT,
  type PersonalAiKeyMetaClient,
  type PersonalAiProviderId,
} from "../roleloop/PersonalAiKeyModal";
import { GlassIrisOrb } from "./GlassIrisOrb";
import "./glass-iris.css";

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
    id: "deepseek",
    label: "DeepSeek",
    shortLabel: "DeepSeek",
    badge: "Best for Harness · Low Cost",
    prefix: "sk-",
    placeholder: "sk-...",
    docsUrl: "https://platform.deepseek.com/api_keys",
    modelSummary: "DeepSeek Flash / V4 Pro · Top coding & reasoning",
    steps: [
      "Click Open DeepSeek Key Page below and sign in.",
      "Click Create new API key and name it RoleLoop.",
      "Copy the full key starting with sk-.",
      "Select DeepSeek, paste the key, and click Verify & Unlock AI Studio.",
    ],
    tip: "Lowest cost per coding run (~₹0.17/run on deepseek-flash) with strong architecture & debugging quality.",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    shortLabel: "Gemini",
    badge: "Best Overall · 250K+ TPM",
    prefix: "AIza",
    placeholder: "AIzaSy...",
    docsUrl: "https://aistudio.google.com/apikey",
    modelSummary: "Gemini 3.8 Flash · Best accuracy for architecture & SQL",
    steps: [
      "Click Open Google Gemini Key Page below and sign in with Google.",
      "Click Create API key (choose any project or create a new one).",
      "Copy the full key starting with AIza (no spaces).",
      "Paste it into the box on the left and click Verify & Unlock AI Studio.",
    ],
    tip: "Free tier needs no credit card and delivers high 250K+ TPM limits with top accuracy for schemas, diagrams, and code.",
  },
  {
    id: "nvidia",
    label: "NVIDIA NIM",
    shortLabel: "NVIDIA NIM",
    badge: "Free ~40 RPM · 100+ Models",
    prefix: "nvapi-",
    placeholder: "nvapi-...",
    docsUrl: "https://build.nvidia.com",
    modelSummary: "DeepSeek V3.1 / Qwen Coder / Llama 3.3 · Free 40 RPM",
    steps: [
      "Click Open NVIDIA NIM Key Page below and create a free NVIDIA Developer account.",
      "Open any model card and click Get API Key (no credit card required).",
      "Copy the full key starting with nvapi-.",
      "Paste it into the box on the left and click Verify & Unlock AI Studio.",
    ],
    tip: "Best high-usage backup key — add it alongside Gemini for automatic 429 failover inside your personal Key Ring.",
  },
  {
    id: "groq",
    label: "Groq",
    shortLabel: "Groq",
    badge: "Fastest · Free 120B/20B",
    prefix: "gsk_",
    placeholder: "gsk_...",
    docsUrl: "https://console.groq.com/keys",
    modelSummary: "OpenAI GPT-OSS 120B/20B (via Groq) · Ultra-fast streaming",
    steps: [
      "Click Open Groq Key Page below and sign in for free (no card required).",
      "Click Create API Key and name it RoleLoop.",
      "Copy the full key starting with gsk_ right away (shown once).",
      "Paste it into the box on the left and click Verify & Unlock AI Studio.",
    ],
    tip: "Fastest token-by-token streaming on open-weight 120B/20B models. Pair with Eco Saver mode to stretch daily tokens.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    shortLabel: "OpenRouter",
    badge: "Free :free Auto-Router",
    prefix: "sk-or-",
    placeholder: "sk-or-v1-...",
    docsUrl: "https://openrouter.ai/keys",
    modelSummary: "OpenRouter Free Auto-Router & Gemma 3 27B :free",
    steps: [
      "Click Open OpenRouter Key Page below and sign in to your account.",
      "Click Create Key and give it a name like RoleLoop Studio.",
      "Copy the full key starting with sk-or-.",
      "Paste it into the box on the left and click Verify & Unlock AI Studio.",
    ],
    tip: "Great free backup router that automatically picks active :free models when your primary key hits quota.",
  },
  {
    id: "openai",
    label: "OpenAI",
    shortLabel: "OpenAI",
    badge: "Paid Credits Optional",
    prefix: "sk-",
    placeholder: "sk-proj-...",
    docsUrl: "https://platform.openai.com/api-keys",
    modelSummary: "GPT-4.1 mini / GPT-4o mini · Reliable structured outputs",
    steps: [
      "Click Open OpenAI Key Page below and sign in to your account.",
      "Click Create new secret key (requires API billing balance).",
      "Copy the full key starting with sk-.",
      "Paste it into the box on the left and click Verify & Unlock AI Studio.",
    ],
    tip: "Note: OpenAI API requires active API credits (separate from ChatGPT Plus).",
  },
];

function detectProviderByPrefix(raw: string): PersonalAiProviderId | null {
  const k = raw.trim();
  if (k.startsWith("nvapi-")) return "nvidia";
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
  const [sampleOpen, setSampleOpen] = useState(false);

  useEffect(() => {
    if (!sampleOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSampleOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sampleOpen]);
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
        keys?: PersonalAiKeyMetaClient["keys"];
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
        keys: json.keys,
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
    <div className="gi-studio min-h-[calc(100dvh-var(--header-height))] w-full min-w-0 max-w-full overflow-x-hidden px-3 py-5 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-8 lg:pb-10">
      <div className="gi-top-glow" />

      <div className="relative z-10 mx-auto w-full max-w-5xl">
        {/* Centered Glass Iris Hero */}
        <div className="mb-6 flex flex-col items-center text-center sm:mb-7">
          <GlassIrisOrb size={116} className="-my-3" />
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/30 bg-[var(--surface)]/90 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--accent)] shadow-[var(--sh-sm)] gi-enter-up">
            <Lock className="h-3 w-3" />
            Personal API Key Required · Zero Shared Keys
          </span>
          <h1
            style={{ animationDelay: "50ms" }}
            className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl gi-enter-up"
          >
            Unlock RoleLoop AI Studio
          </h1>
          <p
            style={{ animationDelay: "90ms" }}
            className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[var(--ink-2)] sm:text-[13.5px] gi-enter-up"
          >
            AI Studio runs exclusively on your own verified API key — connect a free key below
            to open the full architecture, schema, API, and starter-code workspace.
          </p>
        </div>

        {/* Two-Column Integrated RoleLoop Glass Panel */}
        <div
          style={{ animationDelay: "120ms" }}
          className="grid grid-cols-1 gap-4 lg:grid-cols-12 gi-enter-up"
        >
          {/* Left: Provider Picker & Verify Form */}
          <section
            aria-label="Connect personal API key"
            className="min-w-0 rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)]/95 p-4 shadow-[var(--sh)] backdrop-blur-md sm:p-6 lg:col-span-7"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--accent)]/25 bg-[var(--accent)]/10 text-[var(--accent)]">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-extrabold text-[var(--ink)]">
                    Step 1 — Add &amp; Verify Your Key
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
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--ink-3)]">
                Choose Provider
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
                      className={`gi-press min-w-0 rounded-xl border p-2.5 text-left cursor-pointer ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)]/10 shadow-[var(--sh-sm)]"
                          : "border-[var(--line-soft)] bg-[var(--paper)] gi-card-hover"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold text-[var(--ink)]">
                          {p.shortLabel}
                        </span>
                        <span className="shrink-0 font-mono text-[9.5px] text-[var(--ink-3)]">
                          {p.prefix}
                        </span>
                      </div>
                      <p
                        className={`mt-0.5 truncate text-[10px] font-semibold ${
                          active ? "text-[var(--accent)]" : "text-[var(--ink-3)]"
                        }`}
                      >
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
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="ai-studio-gate-key"
                    className="text-xs font-bold text-[var(--ink)]"
                  >
                    {activeProvider.label} API Key
                  </label>
                  {autoDetected && (
                    <span className="rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--accent)]">
                      Auto-detected: {activeProvider.shortLabel}
                    </span>
                  )}
                </div>
                <div className="gi-composer-border relative flex items-center">
                  <input
                    id="ai-studio-gate-key"
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(e) => handleKeyInputChange(e.target.value)}
                    placeholder={`Paste your ${activeProvider.label} key (${activeProvider.placeholder})`}
                    autoComplete="off"
                    spellCheck={false}
                    className="h-11 w-full bg-transparent pl-3.5 pr-10 font-mono text-xs text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                    className="gi-press absolute right-1.5 inline-flex h-10 w-10 sm:h-7 sm:w-7 items-center justify-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--hover)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[var(--ink-3)]">
                  Model engine:{" "}
                  <span className="font-semibold text-[var(--ink-2)]">
                    {activeProvider.modelSummary}
                  </span>
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0 break-words">{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={verifying || !apiKey.trim()}
                className="gi-press flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#2f6bff] px-4 text-xs font-bold text-white shadow-[0_8px_22px_-8px_rgba(79,70,229,0.55)] hover:opacity-95 disabled:opacity-45 cursor-pointer"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying key with {activeProvider.shortLabel}...
                  </>
                ) : (
                  <>
                    Verify &amp; Unlock AI Studio
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSampleOpen(true)}
                className="w-full py-1 text-center text-[11.5px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Preview 1 sample output (no API key needed) →
              </button>
            </form>

            {/* Security Guarantee */}
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 text-[11px] text-[var(--ink-2)]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-bold text-[var(--ink)]">
                  Encrypted &amp; Strictly Private to Your Account
                </p>
                <p className="leading-relaxed">
                  Keys are verified live, encrypted with AES-256-GCM at rest, never shown again
                  in plaintext, never shared with other students, and you can replace or delete
                  your key anytime from RoleLoop&rsquo;s top bar.
                </p>
              </div>
            </div>
          </section>

          {/* Right: 30-Second Setup Guide */}
          <aside
            aria-label="How to get a free API key"
            className="min-w-0 rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)]/90 p-4 shadow-[var(--sh-sm)] backdrop-blur-md sm:p-6 lg:col-span-5"
          >
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/25 bg-[var(--accent)]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--accent)]">
              30-Second Setup Guide
            </span>
            <h2 className="mt-2.5 text-sm font-extrabold text-[var(--ink)]">
              How to get your {activeProvider.label} key
            </h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--ink-2)]">
              {activeProvider.tip}
            </p>

            <ol className="mt-4 space-y-2">
              {activeProvider.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] p-2.5 text-xs text-[var(--ink-2)]"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-white">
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
              className="gi-press mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--accent)]/50 bg-[var(--accent)]/10 px-3 text-xs font-bold text-[var(--accent)] hover:bg-[var(--accent)]/15 no-underline"
            >
              Open {activeProvider.label} Key Page
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <div className="mt-4 border-t border-[var(--line-soft)] pt-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--ink-3)]">
                Quick Free Key Links
              </p>
              <div className="space-y-1.5 text-[11.5px]">
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="gi-press flex items-center justify-between rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2 text-[var(--ink)] gi-card-hover no-underline"
                >
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span className="truncate">Google AI Studio (Best Accuracy)</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--ink-3)]">AIza... ↗</span>
                </a>
                <a
                  href="https://build.nvidia.com"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="gi-press flex items-center justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2 text-[var(--ink)] gi-card-hover no-underline"
                >
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#7c48f0] dark:text-violet-300" />
                    <span className="truncate">NVIDIA NIM (Free ~40 RPM Backup)</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--ink-3)]">nvapi-... ↗</span>
                </a>
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="gi-press flex items-center justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2 text-[var(--ink)] gi-card-hover no-underline"
                >
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2f6bff] dark:text-sky-300" />
                    <span className="truncate">Groq Console (Fastest Free)</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--ink-3)]">gsk_... ↗</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {sampleOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sample AI Studio Blueprint"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSampleOpen(false);
          }}
          className="fixed inset-0 z-[125] flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-5"
        >
          <div className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto rounded-2xl border border-[var(--line-mid)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-[var(--line-soft)] bg-[var(--surface)] px-4 py-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  Read-Only Sample Output · ₹0 Static Preview
                </p>
                <h2 className="truncate text-sm font-extrabold">
                  Campus Hostel Food Delivery · Architecture Snapshot
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSampleOpen(false)}
                aria-label="Close sample preview"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs leading-relaxed">
              <p className="text-[var(--ink-2)]">
                <strong className="text-[var(--ink)]">Assumptions:</strong> 2,000 hostel students on mobile, integer paise for prices, single-region PostgreSQL 16 + Next.js App Router.
              </p>
              <div className="overflow-x-auto rounded-xl border border-[var(--line-soft)]">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[var(--paper-2)] text-[var(--ink-2)]">
                    <tr>
                      <th className="px-3 py-1.5 font-bold">Layer</th>
                      <th className="px-3 py-1.5 font-bold">Choice</th>
                      <th className="px-3 py-1.5 font-bold">Tradeoff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line-soft)]">
                    <tr>
                      <td className="px-3 py-1.5 font-semibold">DB</td>
                      <td className="px-3 py-1.5">PostgreSQL 16</td>
                      <td className="px-3 py-1.5 text-[var(--ink-2)]">ACID inventory locks; needs PgBouncer past ~50 lambdas</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5 font-semibold">Payments</td>
                      <td className="px-3 py-1.5">Razorpay HMAC Webhook</td>
                      <td className="px-3 py-1.5 text-[var(--ink-2)]">Never trust client callback alone; verify idempotency key</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <pre className="overflow-x-auto rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 font-mono text-[11px] text-[var(--ink)]">
{`-- schema.sql
CREATE TABLE orders (
  id UUID PRIMARY KEY,
  student_id UUID NOT NULL,
  total_paise INTEGER NOT NULL CHECK (total_paise > 0),
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_orders_student_created ON orders (student_id, created_at DESC);`}
              </pre>
              <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 space-y-1 text-[11px] text-[var(--ink-2)]">
                <p className="font-bold text-[var(--ink)]">Edge Cases Covered in Full Blueprint</p>
                <p>• Double-click order button → blocked by `UNIQUE(idempotency_key)` (`409` safe replay)</p>
                <p>• Zero/negative quantity or price → rejected by Zod + SQL `CHECK (total_paise &gt; 0)`</p>
                <p>• Full unlocked AI Studio also generates complete folder trees, API contracts, Day 1–5 plan &amp; downloadable starter `.zip`.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
