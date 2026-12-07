"use client";

import type {
  ProcessAuditEntry,
  ProjectRepoFile,
  QualityGateReport,
} from "../domain/types";

const DB_NAME = "roleloop_ide_offline_v1";
const STORE_NAME = "project_drafts";

export interface OfflineIdeRecord {
  key: string;
  files: ProjectRepoFile[];
  qualityReport?: QualityGateReport;
  auditLog?: ProcessAuditEntry[];
  updatedAt: string;
}

function openIdeDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveIdeDraftOffline(
  key: string,
  payload: Omit<OfflineIdeRecord, "key" | "updatedAt">
): Promise<{ ok: boolean; latencyMs: number; updatedAt: string }> {
  const start = typeof performance !== "undefined" ? performance.now() : Date.now();
  const updatedAt = new Date().toISOString();
  const record: OfflineIdeRecord = {
    key,
    ...payload,
    updatedAt,
  };

  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(`roleloop_idb_mirror_${key}`, JSON.stringify(record));
    }
  } catch {
    // ignore quota limits cleanly
  }

  const db = await openIdeDb();
  if (!db) {
    const end = typeof performance !== "undefined" ? performance.now() : Date.now();
    return {
      ok: true,
      latencyMs: Math.max(0.1, Math.round((end - start) * 10) / 10),
      updatedAt,
    };
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => {
        const end = typeof performance !== "undefined" ? performance.now() : Date.now();
        resolve({
          ok: true,
          latencyMs: Math.max(0.1, Math.round((end - start) * 10) / 10),
          updatedAt,
        });
      };
      tx.onerror = () => resolve({ ok: true, latencyMs: 1, updatedAt });
    } catch {
      resolve({ ok: true, latencyMs: 1, updatedAt });
    }
  });
}

export async function loadIdeDraftOffline(
  key: string
): Promise<OfflineIdeRecord | null> {
  const db = await openIdeDb();
  if (db) {
    const fromIdb = await new Promise<OfflineIdeRecord | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve((req.result as OfflineIdeRecord) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (fromIdb) return fromIdb;
  }

  if (typeof window !== "undefined") {
    try {
      const mirror = window.localStorage.getItem(`roleloop_idb_mirror_${key}`);
      if (mirror) return JSON.parse(mirror) as OfflineIdeRecord;
    } catch {
      return null;
    }
  }
  return null;
}

export async function downloadWorkspaceAsZip(
  zipName: string,
  files: ProjectRepoFile[]
): Promise<void> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipName.endsWith(".zip") ? zipName : `${zipName}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
