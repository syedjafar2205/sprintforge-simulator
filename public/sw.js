const CACHE_NAME = "roleloop-app-v5";
const STATIC_CACHE_NAME = "roleloop-static-v3";
const WASM_CACHE_NAME = "roleloop-wasm-v1";
const OFFLINE_URL = "/offline.html";
const MAX_STATIC_CACHE_ENTRIES = 120;
const MAX_WASM_CACHE_ENTRIES = 40;

const ALLOWED_WASM_CDN_PREFIXES = [
  "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/",
  "https://fastly.jsdelivr.net/pyodide/v0.27.2/full/",
  "https://unpkg.com/pyodide@0.27.2/",
  "https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/",
  "https://fastly.jsdelivr.net/npm/sql.js@1.10.3/dist/",
  "https://unpkg.com/sql.js@1.10.3/dist/",
];

function isAllowlistedWasmAsset(url) {
  const full = url.href;
  return ALLOWED_WASM_CDN_PREFIXES.some((prefix) => full.startsWith(prefix));
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache
        .addAll([
          OFFLINE_URL,
          "/manifest.webmanifest",
          "/favicon-192x192.png",
          "/favicon-512x512.png",
        ])
        .catch(() => {})
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                k !== CACHE_NAME &&
                k !== STATIC_CACHE_NAME &&
                k !== WASM_CACHE_NAME
            )
            .map((k) => caches.delete(k))
        )
      ),
    ])
  );
});

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      await Promise.all(keys.slice(0, keys.length - maxEntries).map((k) => cache.delete(k)));
    }
  } catch {
    // ignore cache trim errors
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Cache-first ONLY for pinned, immutable Pyodide/sql.js CDN loader & WASM binaries
  // (cuts cold Python/SQL lab downloads dramatically on repeat hostel/mobile sessions)
  if (url.origin !== self.location.origin) {
    if (isAllowlistedWasmAsset(url)) {
      event.respondWith(
        caches.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) {
              const clone = res.clone();
              event.waitUntil(
                caches
                  .open(WASM_CACHE_NAME)
                  .then((cache) => cache.put(req, clone))
                  .then(() => trimCache(WASM_CACHE_NAME, MAX_WASM_CACHE_ENTRIES))
                  .catch(() => {})
              );
            }
            return res;
          });
        })
      );
    }
    return;
  }

  // STRICT SECURITY RULE: Never cache authenticated API payloads or Next.js data responses
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/data/")) return;

  // Never intercept or serve offline HTML fallback for app icons / favicons
  if (
    url.pathname.startsWith("/apple-touch-icon") ||
    url.pathname.startsWith("/apple-icon") ||
    url.pathname.startsWith("/favicon")
  ) {
    return;
  }

  // Strict cache-first ONLY for content-hashed immutable Next.js bundles & WASM runtimes
  if (url.pathname.startsWith("/_next/static/") || /\.(?:wasm|woff2)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          const ct = (res.headers.get("content-type") || "").toLowerCase();
          if (res && res.ok && res.type === "basic" && !ct.includes("text/html")) {
            const clone = res.clone();
            event.waitUntil(
              caches
                .open(STATIC_CACHE_NAME)
                .then((cache) => cache.put(req, clone))
                .then(() => trimCache(STATIC_CACHE_NAME, MAX_STATIC_CACHE_ENTRIES))
                .catch(() => {})
            );
          }
          return res;
        });
      })
    );
    return;
  }

  // Stale-while-revalidate for unhashed manifests, course assets & images so updates arrive immediately
  if (
    url.pathname.startsWith("/courses/") ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|webmanifest|mjs)$/i.test(url.pathname)
  ) {
    const expectsImage = /\.(?:png|jpg|jpeg|svg|webp|ico)$/i.test(url.pathname);
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            const ct = (res.headers.get("content-type") || "").toLowerCase();
            const validType = expectsImage ? ct.startsWith("image/") : !ct.includes("text/html");
            if (res && res.ok && res.type === "basic" && validType) {
              const clone = res.clone();
              event.waitUntil(
                caches
                  .open(STATIC_CACHE_NAME)
                  .then((cache) => cache.put(req, clone))
                  .then(() => trimCache(STATIC_CACHE_NAME, MAX_STATIC_CACHE_ENTRIES))
                  .catch(() => {})
              );
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  // Network-first for HTML navigations so fresh auth/route updates always apply immediately;
  // serve static zero-PII /offline.html when offline in installed iOS/Android app mode
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() =>
        caches.match(OFFLINE_URL).then((r) => r || Response.error())
      )
    );
  }
});
