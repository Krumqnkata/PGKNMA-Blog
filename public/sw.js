const CACHE_NAME = "pgknma-cache-v4";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/favicon.ico",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/logo-light.png",
  "/logo-dark.png"
];

const PUBLIC_API_PATHS = [
  /^\/api\/posts\/(?:\d+\/?)?$/,
  /^\/api\/events\/?$/,
  /^\/api\/program\/?$/,
  /^\/api\/changelog\/?$/,
  /^\/api\/terms-of-service\/?$/,
  /^\/api\/privacy-policy\/?$/,
  /^\/api\/site-status\/?$/
];

const offlineJson = () => new Response(JSON.stringify({ detail: "Няма връзка със сайта. Проверете интернета и опитайте пак." }), {
  status: 503,
  headers: { "Content-Type": "application/json" }
});

const offlinePage = () => new Response(
  `<!doctype html><html lang="bg"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Няма интернет | ПГКНМА Блог</title>
<style>:root{color-scheme:light dark}body{min-height:90vh;display:grid;place-items:center;margin:0;padding:1.5rem;font:1rem/1.6 system-ui,sans-serif;text-align:center}a{color:inherit;font-weight:600}</style>
<main><h1>Няма интернет</h1><p>Проверете връзката и опитайте пак.</p><p><a href="">Опитай пак</a></p></main></html>`,
  { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
);

const cacheCompleteResponse = async (request, response) => {
  const cacheControl = response.headers.get("Cache-Control") || "";
  if (response.status !== 200 || cacheControl.includes("no-store")) return;

  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  } catch (error) {
    // A cache quota/write error must never replace a valid network response.
    console.warn("[Service Worker] Response could not be cached:", error);
  }
};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

const networkFirstPublicApi = async (request) => {
  try {
    const response = await fetch(request);
    await cacheCompleteResponse(request, response);
    return response;
  } catch {
    return (await caches.match(request)) || offlineJson();
  }
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // CacheStorage cannot store HTTP 206 responses. Media elements use Range
  // requests, so let the browser stream them directly from the web server.
  if (
    request.headers.has("range")
    || request.destination === "video"
    || request.destination === "audio"
  ) return;

  if (url.pathname.startsWith("/api/")) {
    // Searches are not kept for offline use: every typed word would be one more copy.
    const isPublicCacheable = !request.headers.has("Authorization")
      && !url.searchParams.has("search")
      && PUBLIC_API_PATHS.some((pattern) => pattern.test(url.pathname));
    event.respondWith(
      isPublicCacheable
        ? networkFirstPublicApi(request)
        : fetch(request).catch(offlineJson)
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          await cacheCompleteResponse("/index.html", response);
          return response;
        })
        .catch(async () => (
          (await caches.match("/index.html"))
          || (await caches.match("/"))
          || offlinePage()
        ))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const fromNetwork = fetch(request)
        .then(async (response) => {
          await cacheCompleteResponse(request, response);
          return response;
        })
        .catch(() => cached || new Response("", { status: 503 }));
      return cached || fromNetwork;
    })
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "Имате ново известие." };
  }

  event.waitUntil(self.registration.showNotification(data.title || "ПГКНМА Блог", {
    body: data.body || "Имате ново известие.",
    icon: data.icon || "/icon-192.png",
    badge: data.badge || "/icon-192.png",
    tag: data.tag || "pgknma-notification",
    data: { url: data.url || "/" }
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const requestedUrl = new URL(event.notification.data?.url || "/", self.location.origin);
  const targetUrl = requestedUrl.origin === self.location.origin ? requestedUrl.href : self.location.origin;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      for (const client of clients) {
        if ("navigate" in client) await client.navigate(targetUrl);
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow ? self.clients.openWindow(targetUrl) : undefined;
    })
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
