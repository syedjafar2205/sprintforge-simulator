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

const MAX_ZIP_FILES = 250;
const MAX_ZIP_TOTAL_BYTES = 12 * 1024 * 1024;
const FORBIDDEN_ZIP_SEGMENTS = new Set(["..", "__proto__", "constructor", "prototype"]);

function sanitizeZipEntryPath(rawPath: string): string | null {
  const normalized = rawPath.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!normalized || normalized.includes("\0") || /^[a-zA-Z]:/.test(normalized)) {
    return null;
  }
  const segments = normalized.split("/").filter(Boolean);
  if (segments.length === 0) return null;
  for (const seg of segments) {
    if (seg === "." || FORBIDDEN_ZIP_SEGMENTS.has(seg.toLowerCase())) {
      return null;
    }
  }
  return segments.join("/");
}

function sanitizeZipDownloadName(rawName: string): string {
  const stripped = rawName.trim().replace(/\.zip$/i, "");
  const slug = stripped
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${slug || "roleloop-workspace"}.zip`;
}

export async function downloadWorkspaceAsZip(
  zipName: string,
  files: ProjectRepoFile[]
): Promise<void> {
  if (files.length > MAX_ZIP_FILES) {
    throw new Error(`Too many files to export (max ${MAX_ZIP_FILES}).`);
  }
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  let totalBytes = 0;
  for (const file of files) {
    const safePath = sanitizeZipEntryPath(file.path);
    if (!safePath) continue;
    const content = typeof file.content === "string" ? file.content : "";
    totalBytes += content.length;
    if (totalBytes > MAX_ZIP_TOTAL_BYTES) {
      throw new Error("Workspace export exceeds maximum allowed size (12 MB).");
    }
    zip.file(safePath, content);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = sanitizeZipDownloadName(zipName);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
