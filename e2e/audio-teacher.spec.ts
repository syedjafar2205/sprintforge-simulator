import { test, expect } from "@playwright/test";

test("Indian English Audio Teacher loads voices asynchronously, prevents stutters, handles remote failover & stops cleanly", async ({
  page,
}) => {
  test.setTimeout(90000);

  // Inject deterministic Web Speech API stub before app boots to test real browser scheduling & voice selection
  await page.addInitScript(() => {
    const voicesReady = [
      {
        name: "Google US English",
        lang: "en-US",
        localService: false,
        default: true,
        voiceURI: "Google US English",
      },
      {
        name: "Microsoft Neerja Online (Natural) - English (India)",
        lang: "en-IN",
        localService: false,
        default: false,
        voiceURI: "Microsoft Neerja Online (Natural) - English (India)",
      },
      {
        name: "Microsoft Heera - English (India)",
        lang: "en-IN",
        localService: true,
        default: false,
        voiceURI: "Microsoft Heera - English (India)",
      },
    ] as unknown as SpeechSynthesisVoice[];

    let loaded = false;
    const listeners = new Set<EventListener>();
    const spokenLog: Array<{
      text: string;
      lang: string;
      voiceName: string | null;
      queuedAt: number;
      pausedAtSpeak: boolean;
      hadActiveSpeaking: boolean;
    }> = [];
    const cancelTimestamps: number[] = [];
    let activeQueue: SpeechSynthesisUtterance[] = [];
    let speakingNow = false;
    let simulateRemoteFailureOnFirst = false;

    class MockUtterance {
      text: string;
      lang = "";
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      pitch = 1;
      volume = 1;
      onstart: ((ev: Event) => void) | null = null;
      onend: ((ev: Event) => void) | null = null;
      onerror: ((ev: { error?: string }) => void) | null = null;
      onboundary: ((ev: Event) => void) | null = null;
      constructor(text = "") {
        this.text = text;
      }
    }

    (window as unknown as Record<string, unknown>).SpeechSynthesisUtterance = MockUtterance;

    const processNext = () => {
      if (speakingNow || activeQueue.length === 0) return;
      const u = activeQueue[0] as unknown as MockUtterance & { _cancelled?: boolean };
      speakingNow = true;
      window.setTimeout(() => {
        if (u._cancelled) {
          speakingNow = false;
          return;
        }
        if (
          simulateRemoteFailureOnFirst &&
          u.voice &&
          !u.voice.localService
        ) {
          simulateRemoteFailureOnFirst = false;
          activeQueue.shift();
          speakingNow = false;
          u.onerror?.({ error: "network" });
          return;
        }
        u.onstart?.(new Event("start"));
        window.setTimeout(() => {
          if (u._cancelled) {
            speakingNow = false;
            return;
          }
          activeQueue.shift();
          speakingNow = false;
          u.onend?.(new Event("end"));
          processNext();
        }, 45);
      }, 20);
    };

    const synthMock = {
      paused: false,
      get speaking() {
        return speakingNow;
      },
      get pending() {
        return activeQueue.length > 1;
      },
      getVoices() {
        return loaded ? voicesReady : [];
      },
      addEventListener(type: string, cb: EventListener) {
        if (type === "voiceschanged") listeners.add(cb);
      },
      removeEventListener(type: string, cb: EventListener) {
        if (type === "voiceschanged") listeners.delete(cb);
      },
      cancel() {
        cancelTimestamps.push(Date.now());
        for (const item of activeQueue) {
          (item as unknown as { _cancelled?: boolean })._cancelled = true;
        }
        activeQueue = [];
        speakingNow = false;
      },
      resume() {
        this.paused = false;
      },
      pause() {
        this.paused = true;
      },
      speak(utter: SpeechSynthesisUtterance) {
        const u = utter as unknown as MockUtterance;
        spokenLog.push({
          text: u.text,
          lang: u.lang,
          voiceName: u.voice?.name ?? null,
          queuedAt: Date.now(),
          pausedAtSpeak: this.paused,
          hadActiveSpeaking: speakingNow,
        });
        activeQueue.push(utter);
        processNext();
      },
    };

    Object.defineProperty(window, "speechSynthesis", {
      value: synthMock,
      configurable: true,
    });

    (window as unknown as Record<string, unknown>).__speechDebug = {
      spokenLog,
      cancelTimestamps,
      enableRemoteErrorOnce: () => {
        simulateRemoteFailureOnFirst = true;
      },
      triggerVoicesLoaded: () => {
        loaded = true;
        listeners.forEach((cb) => cb(new Event("voiceschanged")));
      },
    };

    window.setTimeout(() => {
      loaded = true;
      listeners.forEach((cb) => cb(new Event("voiceschanged")));
    }, 35);
  });

  const ip = `198.51.105.${(Date.now() % 200) + 10}`;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });

  // Register student and navigate cleanly into /learn
  const email = `audio_teacher_${Date.now()}@testmail.in`;
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator("header").getByRole("button", { name: /^Sign Up \/ Sign In$/i }).click();
  await page.getByRole("button", { name: /^Sign up$/i }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Audio@Pass99");
  await page.locator("#signup-policy-consent").check();
  const otpProm = page.waitForResponse(
    (res) => res.url().includes("/api/auth") && res.request().method() === "POST"
  );
  await page.getByRole("button", { name: /^Continue$/i }).click();
  const otpJson = (await (await otpProm).json()) as { devPreviewCode?: string };
  await page.getByLabel("6-digit verification code").fill(otpJson.devPreviewCode!);
  await page.getByRole("button", { name: /Verify & Continue/i }).click();
  await page.waitForURL(/\/onboarding/);

  await page.getByRole("button", { name: /Starting from Zero/i }).click();
  await page.getByRole("button", { name: /Individual \/ Solo/i }).click();
  await page.getByLabel("Full Name").fill("Aarav Sharma");
  await page.getByLabel(/College \/ University Name/i).fill("NIT Trichy");
  await page.getByRole("button", { name: /^2026$/i }).click();
  await page.getByRole("button", { name: /^Start Learning$/i }).click();
  await page.waitForURL(/\/home/);
  await page.goto("/learn?track=sql");
  await page.waitForURL(/\/learn\?track=sql/);

  // Dismiss Learn walkthrough if shown (waitFor respects timeout, unlike isVisible)
  const tour = page.getByRole("dialog", { name: /Visual Learning Hub Walkthrough/i });
  const tourAppeared = await tour
    .waitFor({ state: "visible", timeout: 2500 })
    .then(() => true)
    .catch(() => false);
  if (tourAppeared) {
    await tour.getByRole("button", { name: /^Skip Tour$/i }).click();
  }

  // Test Listen flow on /learn (Desktop)
  const listenBtn = page.getByRole("button", { name: /^Listen$/i }).first();
  await expect(listenBtn).toBeVisible();
  await listenBtn.click();

  // Live Audio Teacher strip should become visible and announce active chunk
  const stopBtn = page.getByRole("button", { name: /^Stop Audio$/i }).first();
  await expect(stopBtn).toBeVisible();
  await expect(page.locator("body")).toContainText(/Audio Teacher · 1\//i);

  // Wait until at least 3 chunks are spoken
  await page.waitForFunction(
    () => ((window as unknown as { __speechDebug?: { spokenLog: unknown[] } }).__speechDebug?.spokenLog.length ?? 0) >= 3,
    null,
    { timeout: 10000 }
  );

  // Stop audio mid-lesson cleanly
  await stopBtn.click();
  await expect(listenBtn).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/Audio Teacher ·/i);

  const firstRunStats = await page.evaluate(() => {
    const dbg = (window as unknown as {
      __speechDebug: {
        spokenLog: Array<{
          text: string;
          lang: string;
          voiceName: string | null;
          queuedAt: number;
          hadActiveSpeaking: boolean;
        }>;
        cancelTimestamps: number[];
      };
    }).__speechDebug;
    return {
      log: [...dbg.spokenLog],
      firstCancelToFirstSpeakMs:
        dbg.spokenLog[0] && dbg.cancelTimestamps[0]
          ? dbg.spokenLog[0].queuedAt - dbg.cancelTimestamps[0]
          : -1,
    };
  });

  // Verify best Indian English voice was chosen over US Chrome fallback
  expect(firstRunStats.log.length).toBeGreaterThanOrEqual(3);
  expect(firstRunStats.log[0]!.lang).toBe("en-IN");
  expect(firstRunStats.log[0]!.voiceName).toBe(
    "Microsoft Neerja Online (Natural) - English (India)"
  );
  // Verify intentional >= 40ms yield between cancel() and speak() to avoid Chrome/Safari queue race
  expect(firstRunStats.firstCancelToFirstSpeakMs).toBeGreaterThanOrEqual(40);
  // Verify rolling 1-ahead queueing (chunk 2 queued while chunk 1 was actively speaking)
  expect(firstRunStats.log.some((entry) => entry.hadActiveSpeaking)).toBe(true);
  // Verify clean speech text with zero broken slashes/code tokens
  for (const entry of firstRunStats.log) {
    expect(entry.text).not.toContain("`");
    expect(entry.text).not.toContain("or api or health");
    expect(entry.text).not.toContain(", .");
    expect(entry.text.length).toBeLessThanOrEqual(165);
  }

  // Test automatic failover from failing remote voice to zero-latency local en-IN voice + 360px Mobile fit
  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => {
    const dbg = (window as unknown as {
      __speechDebug: {
        spokenLog: unknown[];
        enableRemoteErrorOnce: () => void;
      };
    }).__speechDebug;
    dbg.spokenLog.length = 0;
    dbg.enableRemoteErrorOnce();
  });

  await listenBtn.click();
  await page.waitForFunction(
    () =>
      ((window as unknown as {
        __speechDebug?: { spokenLog: Array<{ voiceName: string | null }> };
      }).__speechDebug?.spokenLog.some(
        (x) => x.voiceName === "Microsoft Heera - English (India)"
      )) ?? false,
    null,
    { timeout: 10000 }
  );

  // Mobile 360px layout must have zero horizontal overflow while Audio Teacher bar is speaking
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2
  );
  expect(overflow).toBe(false);

  await stopBtn.click();
  await expect(listenBtn).toBeVisible();
});
