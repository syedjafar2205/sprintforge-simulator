"use client";

/**
 * Tier 2 Client Fallback — Pro-Only In-Browser WebGPU LLM.
 * Dynamically imports `@mlc-ai/web-llm` ONLY when a verified Pro user explicitly
 * opts in on a WebGPU-capable browser. Zero impact on initial JS bundle or SSR.
 */

export const BROWSER_LLM_DEFAULT_MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";
export const BROWSER_LLM_MODEL_SIZE_LABEL = "~750 MB one-time browser cache";

export interface BrowserLlmStatus {
  supported: boolean;
  loading: boolean;
  ready: boolean;
  progress: number;
  statusText: string;
  modelId: string;
  error: string | null;
}

interface WebLlmEngineLike {
  chat: {
    completions: {
      create: (input: {
        messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
        max_tokens?: number;
        temperature?: number;
      }) => Promise<{
        choices?: Array<{ message?: { content?: string | null } }>;
      }>;
    };
  };
  unload?: () => Promise<void>;
}

interface WebLlmModuleLike {
  CreateMLCEngine?: (
    modelId: string,
    opts?: {
      initProgressCallback?: (report: { progress?: number; text?: string }) => void;
    }
  ) => Promise<WebLlmEngineLike>;
}

let activeEngine: WebLlmEngineLike | null = null;
let loadingPromise: Promise<WebLlmEngineLike> | null = null;
let currentState: BrowserLlmStatus = {
  supported: false,
  loading: false,
  ready: false,
  progress: 0,
  statusText: "Idle",
  modelId: BROWSER_LLM_DEFAULT_MODEL,
  error: null,
};

const listeners = new Set<(state: BrowserLlmStatus) => void>();

function emit(): void {
  const snapshot = { ...currentState };
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function isWebGpuSupported(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

export function getBrowserLlmStatus(): BrowserLlmStatus {
  return {
    ...currentState,
    supported: isWebGpuSupported(),
  };
}

export function subscribeBrowserLlmStatus(
  listener: (state: BrowserLlmStatus) => void
): () => void {
  listeners.add(listener);
  listener(getBrowserLlmStatus());
  return () => {
    listeners.delete(listener);
  };
}

async function importWebLlmModule(): Promise<WebLlmModuleLike> {
  const pkgName = "@mlc-ai/web-llm";
  // Dynamic runtime import with webpackIgnore keeps SSR & initial Next.js bundle at 0 bytes.
  const mod = (await import(/* webpackIgnore: true */ pkgName)) as WebLlmModuleLike;
  if (typeof mod?.CreateMLCEngine !== "function") {
    throw new Error("WebLLM engine module unavailable in this build.");
  }
  return mod;
}

/**
 * Loads the WebGPU browser model ONLY when `isPro === true`.
 */
export async function loadBrowserLlm(options: {
  isPro: boolean;
  modelId?: string;
}): Promise<boolean> {
  if (!options.isPro) {
    currentState = {
      ...currentState,
      supported: isWebGpuSupported(),
      loading: false,
      error: "In-browser WebGPU AI is available for verified Pro members only.",
    };
    emit();
    return false;
  }
  if (!isWebGpuSupported()) {
    currentState = {
      ...currentState,
      supported: false,
      loading: false,
      error: "WebGPU is not supported on this browser. Use a personal API key or Pro Cloud AI instead.",
    };
    emit();
    return false;
  }
  if (activeEngine && currentState.ready) return true;
  if (loadingPromise) {
    try {
      await loadingPromise;
      return true;
    } catch {
      return false;
    }
  }

  const targetModel = options.modelId || BROWSER_LLM_DEFAULT_MODEL;
  currentState = {
    supported: true,
    loading: true,
    ready: false,
    progress: 0,
    statusText: `Preparing ${targetModel} (${BROWSER_LLM_MODEL_SIZE_LABEL})...`,
    modelId: targetModel,
    error: null,
  };
  emit();

  loadingPromise = (async () => {
    const webllm = await importWebLlmModule();
    const engine = await webllm.CreateMLCEngine!(targetModel, {
      initProgressCallback: (report) => {
        const pct =
          typeof report.progress === "number"
            ? Math.max(0, Math.min(100, Math.round(report.progress * 100)))
            : currentState.progress;
        currentState = {
          ...currentState,
          loading: true,
          progress: pct,
          statusText: report.text || `Downloading model weights (${pct}%)...`,
        };
        emit();
      },
    });
    activeEngine = engine;
    currentState = {
      supported: true,
      loading: false,
      ready: true,
      progress: 100,
      statusText: "Cached & ready offline in browser",
      modelId: targetModel,
      error: null,
    };
    emit();
    return engine;
  })();

  try {
    await loadingPromise;
    return true;
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message.includes("Failed to fetch dynamically imported module") ||
          err.message.includes("Cannot find module") ||
          err.message.includes("unavailable")
          ? "Optional WebGPU model package (@mlc-ai/web-llm) is not installed on this deployment. Pro Cloud AI and Personal API Keys are active."
          : err.message.slice(0, 160)
        : "Failed to initialize WebGPU model.";
    currentState = {
      ...currentState,
      loading: false,
      ready: false,
      error: msg,
      statusText: "Unavailable",
    };
    emit();
    return false;
  } finally {
    loadingPromise = null;
  }
}

export async function generateWithBrowserLlm(params: {
  isPro: boolean;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<string | null> {
  if (!params.isPro || !activeEngine || !currentState.ready) return null;
  try {
    const out = await activeEngine.chat.completions.create({
      messages: [
        { role: "system", content: params.systemPrompt },
        { role: "user", content: params.userPrompt },
      ],
      max_tokens: params.maxTokens ?? 420,
      temperature: params.temperature ?? 0.35,
    });
    const text = out.choices?.[0]?.message?.content ?? "";
    return text.trim() || null;
  } catch {
    return null;
  }
}

export async function unloadBrowserLlm(): Promise<void> {
  const eng = activeEngine;
  activeEngine = null;
  loadingPromise = null;
  if (eng && typeof eng.unload === "function") {
    try {
      await eng.unload();
    } catch {
      // ignore unload cleanup errors
    }
  }
  currentState = {
    supported: isWebGpuSupported(),
    loading: false,
    ready: false,
    progress: 0,
    statusText: "Unloaded",
    modelId: BROWSER_LLM_DEFAULT_MODEL,
    error: null,
  };
  emit();
}
