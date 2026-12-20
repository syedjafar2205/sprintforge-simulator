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
        keys: (json as PersonalAiKeyMetaClient).keys,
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
    <div className="gi-studio min-h-[calc(100dvh-64px)] w-full min-w-0 max-w-full overflow-x-hidden px-3 py-5 pb-[88px] sm:px-6 sm:py-8 lg:pb-10">
      <div className="gi-top-glow" />

      <div className="relative z-10 mx-auto w-full max-w-5xl">
        {/* Centered Glass Iris Hero */}
        <div className="mb-6 flex flex-col items-center text-center sm:mb-8">
          <GlassIrisOrb size={124} className="-my-4" />
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#5a4cf5]/40 bg-[#15151a]/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#b4c6ff] backdrop-blur-md gi-enter-up">
            <Lock className="h-3 w-3 text-[#6094ff]" />
            Personal API Key Required · Zero Shared Keys
          </span>
          <h1
            style={{ animationDelay: "50ms" }}
            className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl gi-enter-up"
          >
            Unlock RoleLoop AI Studio
          </h1>
          <p
            style={{ animationDelay: "90ms" }}
            className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#9ba0b2] sm:text-[13.5px] gi-enter-up"
          >
            AI Studio runs exclusively on your own verified API key — RoleLoop does not provide
            free or shared server keys here. Connect a valid key below to launch the Glass Iris
            architecture, schema, API, and code workspace.
          </p>
        </div>

        {/* Two-Column Glass Panel */}
        <div
          style={{ animationDelay: "130ms" }}
          className="grid grid-cols-1 gap-4 lg:grid-cols-12 gi-enter-up"
        >
          {/* Left: Provider Picker & Verify Form */}
          <section
            aria-label="Connect personal API key"
            className="min-w-0 rounded-2xl border border-white/10 bg-[#131317]/90 p-4 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-6 lg:col-span-7"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#5a4cf5]/40 bg-[#2f6bff]/15 text-[#7ca4ff]">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-white">
                    Step 1 — Add & Verify Your Key
                  </h2>
                  <p className="truncate text-[11px] text-[#8c91a4]">
                    Invalid keys cannot open AI Studio
                  </p>
                </div>
              </div>
              <Sparkles className="h-4 w-4 shrink-0 text-[#7c48f0]" />
            </div>

            {/* Provider Picker */}
            <div className="mt-4">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#70758a]">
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
                          ? "border-[#5a4cf5]/80 bg-gradient-to-br from-[#2f6bff]/18 to-[#5a4cf5]/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                          : "border-white/[0.08] bg-[#18181d] gi-card-hover"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-semibold text-white">
                          {p.shortLabel}
                        </span>
                        <span className="shrink-0 font-mono text-[9.5px] text-[#8c91a4]">
                          {p.prefix}
                        </span>
                      </div>
                      <p
                        className={`mt-0.5 truncate text-[10.5px] font-medium ${
                          active ? "text-[#9cb8ff]" : "text-[#70758a]"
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
                    className="text-xs font-medium text-[#d7dbeb]"
                  >
                    {activeProvider.label} API Key
                  </label>
                  {autoDetected && (
                    <span className="rounded-full border border-[#2f6bff]/40 bg-[#2f6bff]/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#9cb8ff]">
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
                    className="h-11 w-full bg-transparent pl-3.5 pr-10 font-mono text-xs text-white placeholder:text-[#6e7386] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                    className="gi-press absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#8c91a4] hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#70758a]">
                  Model engine:{" "}
                  <span className="text-[#a5aec8]">{activeProvider.modelSummary}</span>
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2.5 text-xs text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span className="min-w-0 break-words">{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={verifying || !apiKey.trim()}
                className="gi-press flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2f6bff] to-[#5a4cf5] px-4 text-xs font-semibold text-white shadow-[0_10px_28px_-10px_rgba(47,107,255,0.75)] hover:opacity-95 disabled:opacity-40 cursor-pointer"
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

            {/* Security Guarantee */}
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#2f6bff]/25 bg-[#171923] p-3 text-[11px] text-[#9ba0b2]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#6094ff]" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold text-white">
                  Encrypted & Strictly Private to Your Account
                </p>
                <p className="leading-relaxed">
                  Keys are verified live, encrypted with AES-256-GCM at rest, never shown again
                  in plaintext, never shared with other students, and you can replace or delete
                  your key anytime inside AI Studio.
                </p>
              </div>
            </div>
          </section>

          {/* Right: 30-Second Setup Guide */}
          <aside
            aria-label="How to get a free API key"
            className="min-w-0 rounded-2xl border border-white/10 bg-[#131317]/85 p-4 backdrop-blur-xl sm:p-6 lg:col-span-5"
          >
            <span className="inline-flex items-center gap-1 rounded-full border border-[#5a4cf5]/35 bg-[#5a4cf5]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#b4c6ff]">
              30-Second Setup Guide
            </span>
            <h2 className="mt-2.5 text-sm font-semibold text-white">
              How to get your {activeProvider.label} key
            </h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#9ba0b2]">
              {activeProvider.tip}
            </p>

            <ol className="mt-4 space-y-2">
              {activeProvider.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-[#18181d] p-2.5 text-xs text-[#c7cde0]"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2f6bff] to-[#5a4cf5] text-[10px] font-bold text-white">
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
              className="gi-press mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#5a4cf5]/55 bg-[#2f6bff]/12 px-3 text-xs font-semibold text-[#b8ccff] hover:bg-[#2f6bff]/20 no-underline"
            >
              Open {activeProvider.label} Key Page
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <div className="mt-4 border-t border-white/[0.08] pt-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#70758a]">
                Quick Free Key Links
              </p>
              <div className="space-y-1.5 text-[11.5px]">
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="gi-press flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#18181d] px-3 py-2 text-[#e0e4f2] gi-card-hover no-underline"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#6094ff]" />
                    Google AI Studio (Best Accuracy)
                  </span>
                  <span className="font-mono text-[10px] text-[#8c91a4]">AIza... ↗</span>
                </a>
                <a
                  href="https://build.nvidia.com"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="gi-press flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#18181d] px-3 py-2 text-[#e0e4f2] gi-card-hover no-underline"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#818cf8]" />
                    NVIDIA NIM (Free ~40 RPM Backup)
                  </span>
                  <span className="font-mono text-[10px] text-[#8c91a4]">nvapi-... ↗</span>
                </a>
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="gi-press flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#18181d] px-3 py-2 text-[#e0e4f2] gi-card-hover no-underline"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#7c48f0]" />
                    Groq Console (Fastest Free)
                  </span>
                  <span className="font-mono text-[10px] text-[#8c91a4]">gsk_... ↗</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
