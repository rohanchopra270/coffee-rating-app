// Bumped from v1: the old version cached far too much (see isImmutableAsset
// below). The activate handler deletes every cache whose key isn't the
// current one, so bumping this name is what evicts the bad entries from
// devices that already installed v1.
const CACHE_NAME = "coffee-connoisseur-shell-v3";

// "/" is deliberately NOT precached as a navigation response. It's only used
// as the offline fallback, fetched fresh at install time.
const OFFLINE_FALLBACK = "/";
const APP_SHELL = [OFFLINE_FALLBACK, "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      ),
  );
  self.clients.claim();
});

// Only content-addressed, immutable files may be served cache-first.
//
// This is the whole point of the v2 rewrite. Previously *every* same-origin
// GET that wasn't a navigation was cached forever — which silently included
// Next.js's client-side navigation payloads (`/profile?_rsc=<hash>`). Those
// carry the actual page data, and their URL is stable within a build, so the
// first visit to a tab was frozen in place: create a club, tap through to
// Profile, and you'd be served the pre-club payload indefinitely. It looked
// like clubs going missing rather than like a cache.
//
// /_next/static/ is hashed per build, so it's safe to keep forever. Icons and
// the manifest are static files we control. Everything else — pages, RSC
// payloads, API traffic, signed photo URLs — goes to the network.
function isImmutableAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Navigations: network-first, falling back to the cached shell offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_FALLBACK).then((res) => res ?? Response.error()),
      ),
    );
    return;
  }

  if (isImmutableAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            // Only store successful, complete responses. Caching an opaque or
            // partial response would poison the cache for the whole build.
            if (response.ok && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Everything else (RSC payloads, Supabase calls, anything dynamic) is left
  // to the network untouched — no respondWith, no caching.
});
