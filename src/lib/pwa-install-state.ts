"use client";

export const PWA_INSTALLED_STORAGE_KEY = "roleloop_pwa_installed";
export const PWA_INSTALLED_EVENT = "roleloop:pwa-installed";

export function isPwaInstalledSync(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.matchMedia?.("(display-mode: minimal-ui)")?.matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return true;
    if (window.localStorage.getItem(PWA_INSTALLED_STORAGE_KEY) === "1") return true;
  } catch {
    // ignore storage errors
  }
  return false;
}

export async function checkPwaInstalledAsync(): Promise<boolean> {
  if (isPwaInstalledSync()) return true;
  if (typeof window === "undefined") return false;
  try {
    const nav = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ id?: string; platform?: string }>>;
    };
    if (typeof nav.getInstalledRelatedApps === "function") {
      const apps = await nav.getInstalledRelatedApps();
      if (Array.isArray(apps) && apps.length > 0) {
        markPwaInstalled();
        return true;
      }
    }
  } catch {
    // browser does not support or blocked API
  }
  return false;
}

export function markPwaInstalled(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, "1");
  } catch {
    // ignore storage errors
  }
  try {
    window.dispatchEvent(new Event(PWA_INSTALLED_EVENT));
  } catch {
    // ignore event errors
  }
}
