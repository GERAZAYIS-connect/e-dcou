"use client"

import { useEffect, useSyncExternalStore } from "react"
import { lireLangue, type Locale } from "../i18n"
import { translateApiError, unexpectedErrorMessage } from "../i18n/api-errors"

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}

/** Appel JSON vers l'API interne. `body` peut être un objet (JSON) ou un FormData (fichier). */
export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
    headers: opts.body !== undefined && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
    credentials: "same-origin",
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/connexion")) {
      window.location.href = `/connexion?next=${encodeURIComponent(window.location.pathname)}`
    }
    throw new ApiError(data?.error ?? `Erreur ${res.status}`, res.status)
  }
  return data as T
}

/** Texte d'affichage uniquement ; pour la logique, lire l'erreur originale. */
export function errorMessage(e: unknown, locale?: Locale): string {
  if (e instanceof Error && !(e instanceof ApiError)) return e.message
  const langue = locale ?? lireLangue(typeof document === "undefined" ? undefined : document.documentElement.lang.toLowerCase().split("-")[0])
  return translateApiError(e instanceof ApiError ? e.message : unexpectedErrorMessage, langue)
}

export async function uploadFile(file: File, options?: { usage: "photo-identite" }): Promise<{ id: string; nom: string; avertissement?: string }> {
  const fd = new FormData()
  fd.append("file", file)
  if (options) fd.append("usage", options.usage)
  return api("/files", { body: fd })
}

interface Snapshot<T> {
  data: T
  loaded: boolean
  error: string | null
}

const resources = new Set<{ refresh: () => Promise<void>; active: () => boolean }>()

/** Recharge toutes les ressources affichées et attend la fin des rechargements (mutation → données à jour). */
export async function invalidateAll() {
  await Promise.all([...resources].filter((r) => r.active()).map((r) => r.refresh()))
}

/** Ressource distante mise en cache au niveau module et partagée entre composants. */
export function createResource<T>(path: string, initial: T) {
  let snap: Snapshot<T> = { data: initial, loaded: false, error: null }
  const serverSnap = snap
  const subs = new Set<() => void>()
  let inflight: Promise<void> | null = null

  const set = (next: Snapshot<T>) => {
    snap = next
    subs.forEach((s) => s())
  }

  const refresh = () => {
    inflight ??= api<T>(path)
      .then((data) => set({ data, loaded: true, error: null }))
      .catch((e) => set({ ...snap, loaded: true, error: errorMessage(e) }))
      .finally(() => {
        inflight = null
      })
    return inflight
  }

  resources.add({ refresh, active: () => subs.size > 0 })

  const subscribe = (cb: () => void) => {
    subs.add(cb)
    return () => {
      subs.delete(cb)
    }
  }

  /** `enabled = false` : ne rien charger (la rubrique ne concerne pas le rôle de l'utilisateur). */
  function use(enabled = true) {
    const s = useSyncExternalStore(subscribe, () => snap, () => serverSnap)
    useEffect(() => {
      if (enabled) void refresh()
    }, [enabled])
    return s
  }

  return { use, refresh, get: () => snap.data }
}

/** Mutation suivie du rechargement des données affichées, attendu avant de poursuivre. */
export async function mutate<T>(path: string, method: string, body?: unknown): Promise<T> {
  const out = await api<T>(path, { method, body: body ?? {} })
  await invalidateAll()
  return out
}

export function downloadText(filename: string, content: string, mime = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
