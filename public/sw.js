const CACHE_PREFIX = "dcou-public-static-v"
const CACHE = `${CACHE_PREFIX}2`
const LEGACY_CACHE = "dcou-v1"
const PUBLIC_ASSETS = new Map([
  ["/manifest.webmanifest", "manifest"],
  ["/apple-icon.png", "image"],
  ["/icon-dark-32x32.png", "image"],
  ["/icon-light-32x32.png", "image"],
  ["/icon.svg", "image"],
])
const NEXT_STATIC = /^\/_next\/static\/(?:chunks|css|media)\/(?:[\w.-]+\/)*[\w.-]+\.(?:js|mjs|css|woff2?|ttf|otf|png|jpe?g|gif|webp|avif|svg|ico)$/
const ASSET_TYPES = new Map([
  ["script", /^(?:text|application)\/(?:java|ecma)script$/],
  ["style", /^text\/css$/],
  ["font", /^(?:font\/[\w.+-]+|application\/(?:font-woff|vnd\.ms-fontobject))$/],
  ["image", /^image\/[\w.+-]+$/],
  ["manifest", /^application\/(?:manifest\+)?json$/],
])

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key !== CACHE && (key === LEGACY_CACHE || key.startsWith(CACHE_PREFIX)))
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

function offlinePage() {
  return new Response(
    '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Hors connexion · Offline</title><h1>Vous êtes hors connexion</h1><p>Reconnectez-vous puis actualisez cette page.</p><section lang="en"><h2>You are offline</h2><p>Reconnect to the internet, then reload this page.</p></section></html>',
    {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
        "X-Content-Type-Options": "nosniff",
      },
    },
  )
}

function cacheable(response, expectedType, immutable) {
  const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? ""
  const directives = (response.headers.get("cache-control") ?? "").toLowerCase().split(",").map((part) => part.trim().split("=")[0])
  const vary = response.headers.get("vary") ?? ""
  return response.status === 200 && response.type === "basic" && !response.redirected &&
    expectedType.test(contentType) && directives.includes("public") &&
    (!immutable || directives.includes("immutable")) &&
    !directives.some((directive) => ["private", "no-store", "no-cache"].includes(directive)) &&
    !/(?:\*|\bcookie\b|\bauthorization\b)/i.test(vary)
}

async function serveAsset(request, expectedType, immutable) {
  let cache, cached
  try {
    cache = await caches.open(CACHE)
    cached = await cache.match(request)
  } catch {
    // Cache Storage can be unavailable; the network still works.
  }
  if (immutable && cached) return cached

  let response
  try {
    response = await fetch(request, { credentials: "omit" })
  } catch (error) {
    if (cached) return cached
    throw error
  }

  try {
    if (cacheable(response, expectedType, immutable)) {
      await cache?.put(request, response.clone())
    } else if (cached) {
      await cache?.delete(request)
    }
  } catch {
    // A failed cache write must not interrupt delivery of the response.
  }
  return response
}

self.addEventListener("fetch", (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== self.location.origin) return

  // Never read or write a cached document, even for public navigations.
  if (request.mode === "navigate" && url.pathname !== "/api" && !url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request).catch(offlinePage))
    return
  }

  if (url.search || request.headers.has("authorization") || request.headers.has("range") ||
    request.cache === "no-store" || request.cache === "no-cache" || request.cache === "reload") return

  const expectedType = ASSET_TYPES.get(request.destination)
  const immutable = NEXT_STATIC.test(url.pathname) && request.destination !== "manifest"
  if (expectedType && (immutable || PUBLIC_ASSETS.get(url.pathname) === request.destination)) {
    event.respondWith(serveAsset(request, expectedType, immutable))
  }
})
