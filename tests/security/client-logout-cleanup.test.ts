import { describe, it, expect, vi, beforeEach } from "vitest";
import { clearAllClientSessionData } from "../../src/lib/client-logout-cleanup";

describe("clearAllClientSessionData (shared-device mobile/lab logout)", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    const sessionStore = new Map<string, string>();
    const deleteDatabase = vi.fn();

    vi.stubGlobal("window", {
      localStorage: {
        get length() {
          return store.size;
        },
        key: (idx: number) => Array.from(store.keys())[idx] ?? null,
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
      sessionStorage: {
        setItem: (k: string, v: string) => sessionStore.set(k, v),
        clear: () => sessionStore.clear(),
        get length() {
          return sessionStore.size;
        },
      },
      indexedDB: {
        deleteDatabase,
      },
    });
  });

  it("wipes all user/draft/code roleloop_* keys while preserving benign UI prefs and deletes offline IDE DB", () => {
    window.localStorage.setItem("roleloop_user", '{"email":"student@college.edu"}');
    window.localStorage.setItem("roleloop_saved_login", '{"email":"student@college.edu"}');
    window.localStorage.setItem("roleloop_idb_mirror_task1", "console.log('secret')");
    window.localStorage.setItem("roleloop_qualifier_draft", "{}");
    window.localStorage.setItem("roleloop_theme", "dark");
    window.localStorage.setItem("roleloop-theme", "dark");
    window.localStorage.setItem("roleloop_pwa_prompt_dismissed_permanent", "1");
    window.sessionStorage.setItem("roleloop_temp_token", "abc");

    clearAllClientSessionData();

    expect(window.localStorage.getItem("roleloop_user")).toBeNull();
    expect(window.localStorage.getItem("roleloop_saved_login")).toBeNull();
    expect(window.localStorage.getItem("roleloop_idb_mirror_task1")).toBeNull();
    expect(window.localStorage.getItem("roleloop_qualifier_draft")).toBeNull();
    expect(window.localStorage.getItem("roleloop_theme")).toBe("dark");
    expect(window.localStorage.getItem("roleloop-theme")).toBe("dark");
    expect(window.localStorage.getItem("roleloop_pwa_prompt_dismissed_permanent")).toBe("1");
    expect(window.sessionStorage.length).toBe(0);
    expect(window.indexedDB.deleteDatabase).toHaveBeenCalledWith("roleloop_ide_offline_v1");
  });
});
