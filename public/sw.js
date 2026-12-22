// Coquille hors ligne : les pages visitées et les ressources statiques restent disponibles.
// Les réponses de l'API ne sont jamais mises en cache (données personnelles).
const CACHE = "dcou-v1"
const PRECACHE = ["/", "/connexion", "/verification", "/manifest.webmanifest"]

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(req).then((r) => r || caches.match("/"))))
    return
  }
  event.respondWith(
    caches.match(req).then((cache) =>
      cache ||
      fetch(req).then((res) => {
        if (res.ok) {
          const copie = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copie))
        }
        return res
      }),
    ),
  )
})
