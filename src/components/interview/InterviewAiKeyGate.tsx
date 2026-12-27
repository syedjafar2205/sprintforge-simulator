"use client";

import React, { useState } from "react";
import {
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
  detectPersonalAiProviderClient,
  type PersonalAiKeyMetaClient,
  type PersonalAiProviderId,
} from "../roleloop/PersonalAiKeyModal";
import { Button, Card, Label } from "../roleloop/ui";
import { HairlineFigure } from "../ui/HairlineFigure";

interface ProviderGuide {
  id: PersonalAiProviderId;
  label: string;
  badge: string;
  prefix: string;
  placeholder: string;
  docsUrl: string;
  steps: string[];
  note: string;
}

const INTERVIEW_PROVIDERS: ProviderGuide[] = [
  {
    id: "deepseek",
    label: "DeepSeek",
    badge: "Harness · Low Cost",
    prefix: "sk-",
    placeholder: "sk-...",
    docsUrl: "https://platform.deepseek.com/api_keys",
    steps: [
      "Click Open DeepSeek Key Page and sign in to your account.",
      "Click Create new API key and name it RoleLoop Interview.",
      "Copy the full key starting with sk-.",
      "Select DeepSeek, paste it below, and click Verify & Unlock Interview.",
    ],
    note: "Great for deep technical coaching, edge-case scoring, and Harness Lab runs.",
  },
  {
    id: "groq",
    label: "Groq",
    badge: "Fastest · Free",
    prefix: "gsk_",
    placeholder: "gsk_...",
    docsUrl: "https://console.groq.com/keys",
    steps: [
      "Click Open Groq Key Page and sign in with Google or email (free, no card needed).",
      "Click Create API Key and name it RoleLoop Interview.",
      "Copy the full key starting with gsk_ (shown once).",
      "Paste it below and click Verify & Unlock Interview.",
    ],
    note: "Recommended for interviews — answers in under 1 second for real-time back-and-forth.",
  },
  {
    id: "gemini",
    label: "Google AI Studio",
    badge: "Free · High Quota",
    prefix: "AIza",
    placeholder: "AIzaSy...",
    docsUrl: "https://aistudio.google.com/apikey",
    steps: [
      "Click Open Google AI Studio and sign in with your Google account.",
      "Click Create API key (select any project or create a new one).",
      "Copy the full key starting with AIza (no spaces).",
      "Paste it below and click Verify & Unlock Interview.",
    ],
    note: "Great accuracy for Java, SQL, System Design & detailed end-of-round feedback. No credit card needed.",
  },
  {
    id: "nvidia",
    label: "NVIDIA NIM",
    badge: "Free ~40 RPM",
    prefix: "nvapi-",
    placeholder: "nvapi-...",
    docsUrl: "https://build.nvidia.com",
    steps: [
      "Click Open NVIDIA NIM and create a free NVIDIA Developer account.",
      "Open any model card and click Get API Key (no card required).",
      "Copy the full key starting with nvapi-.",
      "Paste it below and click Verify & Unlock Interview.",
    ],
    note: "Strong free backup option with 40 requests/minute across top open-weight models.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    badge: "Free Auto-Router",
    prefix: "sk-or-",
    placeholder: "sk-or-v1-...",
    docsUrl: "https://openrouter.ai/keys",
    steps: [
      "Click Open OpenRouter and sign in to your free account.",
      "Click Create Key and give it a name like RoleLoop.",
      "Copy the full key starting with sk-or-.",
      "Paste it below and click Verify & Unlock Interview.",
    ],
    note: "Automatically routes to active free models whenever you need a quick backup.",
  },
];

export function InterviewAiKeyGate({
  onUnlocked,
  onCancel,
  isEditingExisting = false,
}: {
  onUnlocked: (meta: PersonalAiKeyMetaClient) => void;
  onCancel?: () => void;
  isEditingExisting?: boolean;
}) {
  const [provider, setProvider] = useState<PersonalAiProviderId>("groq");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const active =
    INTERVIEW_PROVIDERS.find((p) => p.id === provider) ?? INTERVIEW_PROVIDERS[0];

  function handleInputChange(val: string) {
    setApiKey(val);
    setErrorMsg(null);
    const detected = detectPersonalAiProviderClient(val, provider);
    if (detected && detected !== provider) {
      setProvider(detected);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = apiKey.trim();
    if (trimmed.length < 10 || /\s/.test(trimmed)) {
      setErrorMsg(`Paste a valid ${active.label} API key starting with "${active.prefix}" (no spaces).`);
      return;
    }

    setVerifying(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: trimmed,
          label: `${active.label} Key`,
          setAsPrimary: true,
          testKey: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as Partial<PersonalAiKeyMetaClient> & {
        error?: string;
        meta?: PersonalAiKeyMetaClient;
      };
      if (!res.ok) {
        setErrorMsg(
          json.error ?? `Could not verify your ${active.label} key. Double-check and try again.`
        );
        return;
      }

      const nextMeta: PersonalAiKeyMetaClient = json.meta ?? {
        configured: true,
        provider: json.provider ?? provider,
        maskedHint: json.maskedHint ?? `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`,
        updatedAt: json.updatedAt ?? new Date().toISOString(),
        keys: json.keys,
      };
      window.dispatchEvent(new CustomEvent(AI_KEY_UPDATED_EVENT, { detail: nextMeta }));
      onUnlocked(nextMeta);
    } catch {
      setErrorMsg("Network error verifying your key. Please check your connection and retry.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <Card className="p-4 sm:p-6 bg-[var(--surface)] border border-[var(--line-mid)] space-y-5">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--line-soft)]">
        <div className="space-y-1 min-w-0 flex-1">
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ink)] bg-[var(--yellow)] px-2.5 py-0.5 text-[11px] font-bold text-[#16182e]">
            <Lock className="h-3 w-3" />
            {isEditingExisting ? "Switch Interview AI Key" : "Connect Free AI Key to Unlock"}
          </span>
          <h2 className="headline text-lg sm:text-xl text-[var(--ink)]">
            Enable Real-Time AI Interviews
          </h2>
          <p className="text-xs text-[var(--ink-2)] max-w-xl leading-relaxed">
            Add <strong>one free API key</strong> so Arjun &amp; Meera ask fresh dynamic questions, react to what you actually say, and grade answers accurately in real time.
          </p>
        </div>
        {onCancel ? (
          <Button type="button" size="sm" onClick={onCancel} className="!h-8 text-xs shrink-0">
            Cancel
          </Button>
        ) : (
          <HairlineFigure
            name="padlock"
            size="sm"
            label="Secure encrypted API key lock"
            className="hidden sm:block !mx-0 !w-[128px] shrink-0"
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: 4 clean provider choices + single key input */}
        <form onSubmit={handleSubmit} className="lg:col-span-6 space-y-4">
          <div className="space-y-2">
            <Label className="!text-[11px]">1. Choose a Free Provider (Pick 1)</Label>
            <div className="grid grid-cols-2 gap-2.5">
              {INTERVIEW_PROVIDERS.map((p, idx) => {
                const selected = p.id === provider;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setProvider(p.id);
                      setErrorMsg(null);
                    }}
                    className={`relative rounded-xl p-3 text-left cursor-pointer transition-colors ${
                      idx === 0 ? "col-span-2" : ""
                    } ${
                      selected
                        ? "border-2 border-[var(--accent)] bg-[#eef2ff] dark:bg-[#23264d] shadow-sm"
                        : "border border-[var(--line-mid)] bg-[var(--paper-2)] hover:border-[var(--accent)]/60"
                    }`}
                  >
                    {selected && (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent)] absolute top-2.5 right-2.5 shrink-0" />
                    )}
                    <p className="text-xs font-bold text-[var(--ink)] pr-5 truncate">{p.label}</p>
                    <p className="text-[10.5px] font-semibold text-[var(--ink-3)] mt-0.5 truncate">
                      {p.badge}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="interview-ai-key-input" className="!text-[11px]">
              2. Paste Your {active.label} Key
            </Label>
            <div className="relative">
              <KeyRound className="h-4 w-4 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="interview-ai-key-input"
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => handleInputChange(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder={active.placeholder}
                className="w-full h-11 rounded-xl border border-[var(--line-mid)] bg-[var(--paper-2)] pl-9 pr-10 font-mono text-base sm:text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? "Hide API key" : "Show API key"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-[11px] text-[var(--ink-3)]">
              Starts with <code className="font-mono font-bold text-[var(--ink-2)]">{active.prefix}</code> · Saved securely with AES-256 encryption.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs font-bold text-[var(--danger)]"
            >
              {errorMsg}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={verifying || !apiKey.trim()}
            className="w-full justify-center"
          >
            {verifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying Key...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Verify &amp; Unlock Interview
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <p className="inline-flex items-start gap-1.5 text-[11px] text-[var(--ink-3)] leading-snug">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
            Your key stays private to your account only and works automatically in both AI Studio and Live Interviews. You can remove it anytime from AI Key in the top bar.
          </p>
        </form>

        {/* RIGHT: Step-by-step setup guide for the selected provider */}
        <div className="lg:col-span-6 rounded-2xl border border-[var(--line-soft)] bg-[var(--paper-2)]/70 p-4 sm:p-5 space-y-3.5">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[var(--ink)]">
              How to get your free {active.label} key (takes 30 seconds)
            </p>
            <p className="text-[11px] text-[var(--ink-3)]">{active.note}</p>
          </div>

          <ol className="space-y-2.5 text-xs text-[var(--ink-2)] leading-relaxed">
            {active.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-white font-mono text-[10.5px] font-bold shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <a
            href={active.docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn press !h-10 text-xs inline-flex items-center justify-center gap-1.5 w-full no-underline font-bold"
          >
            Open {active.label} Key Page
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </Card>
  );
}
