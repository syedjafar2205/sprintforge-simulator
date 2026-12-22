"use client";

/**
 * Benign UI preference keys that carry zero PII or user-authored content
 * and can safely survive sign-out on shared college lab PCs / mobile devices.
 */
const PRESERVED_LOCAL_STORAGE_KEYS = new Set<string>([
  "roleloop_theme",
  "roleloop-theme",
  "roleloop_pwa_dismissed",
  "roleloop_pwa_prompt_dismissed_permanent",
  "roleloop_pwa_prompt_dismissed_at",
  "roleloop_pwa_installed",
  "roleloop_audio_voice",
  "roleloop_ide_font_idx",
  "roleloop_sidebar_collapsed_sections",
]);

/**
 * Shared-device & mobile logout cleanup.
 * Wipes all user/institute/draft/code `roleloop_*` localStorage entries,
 * clears sessionStorage, and deletes the offline IDE IndexedDB database
 * so the next student on a shared lab PC or phone never sees prior code,
 * saved emails, resume drafts, or AI chat threads.
 */
export function clearAllClientSessionData(): void {
  if (typeof window === "undefined") return;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (
        key.startsWith("roleloop_") &&
        !PRESERVED_LOCAL_STORAGE_KEYS.has(key) &&
        !key.startsWith("roleloop_tour_v2_done_")
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota/privacy-mode errors
  }

  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore sessionStorage errors
  }

  try {
    if (typeof window.indexedDB !== "undefined") {
      window.indexedDB.deleteDatabase("roleloop_ide_offline_v1");
    }
  } catch {
    // Ignore IndexedDB errors in restricted contexts
  }
}
