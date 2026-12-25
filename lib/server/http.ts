import crypto from "node:crypto"
import { isIP } from "node:net"
import { db, synchroniserBase, type Db } from "./db"
import { log } from "./observability"
import { parseDateNaissance } from "../age"
import { STAFF_ROLES, type Role, type SessionUser } from "../types"

export const SESSION_COOKIE = "dcou_session"
const SESSION_MINUTES = 7 * 24 * 60
const ENROLEMENT_MINUTES = 15
export type ModeSession = "password" | "totp" | "enrolement"

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

/** Interrompt la requête avec une erreur lisible par l'utilisateur. */
export function fail(status: number, message: string): never {
  throw new HttpError(status, message)
}

// ── Mots de passe et sessions ───────────────────────────────

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16)
  return `${salt.toString("hex")}:${crypto.scryptSync(password, salt, 64).toString("hex")}`
}

export function verifyPassword(password: string, stored: unknown): boolean {
  if (typeof stored !== "string" || !/^[a-f0-9]{32}:[a-f0-9]{128}$/i.test(stored)) return false
  const [salt, hash] = stored.split(":")
  const expected = Buffer.from(hash, "hex")
  const actual = crypto.scryptSync(password, Buffer.from(salt, "hex"), expected.length)
  return crypto.timingSafeEqual(actual, expected)
}

export function initiales(prenom: string, nom: string): string {
  return `${prenom.trim()[0] ?? ""}${nom.trim()[0] ?? ""}`.toUpperCase() || "?"
}

export function mfaObligatoire(role: Role): boolean {
  return role === "SUPERADMIN" || (process.env.NODE_ENV === "production" && STAFF_ROLES.includes(role))
}

export function exigerSessionComplete(user: SessionUser, method: string, path: string) {
  if (!user.enrolementMfaRequis) return
  if (method === "POST" && (path === "/auth/2fa/setup" || path === "/auth/2fa/activer")) return
  fail(403, "Activez la double authentification dans Mon compte pour accéder à l’espace DCOU.")
}

export function toSessionUser(u: Record<string, any>): SessionUser {
  const naissance = u.role === "ETUDIANT" && typeof u.date_naissance === "string" ? parseDateNaissance(u.date_naissance) : null
  return {
    id: u.id,
    role: u.role,
    nom: u.nom,
    prenom: u.prenom,
    email: u.email,
    matricule: u.matricule ?? undefined,
    telephone: u.telephone ?? undefined,
    dateNaissance: naissance ? [String(naissance.y).padStart(4, "0"), String(naissance.m).padStart(2, "0"), String(naissance.d).padStart(2, "0")].join("-") : undefined,
    faculte: u.faculte ?? undefined,
    niveau: u.niveau ?? undefined,
    batiment: u.batiment ?? undefined,
    deuxFacteurs: !!u.totp_actif,
    enrolementMfaRequis: mfaObligatoire(u.role) && !u.totp_actif ? true : undefined,
    initiales: initiales(u.prenom, u.nom),
  }
}

function dureeSession(mode: ModeSession): number {
  return mode === "enrolement" ? ENROLEMENT_MINUTES : SESSION_MINUTES
}

export function createSession(d: Db, userId: number, mode: ModeSession = "password"): string {
  const token = crypto.randomBytes(32).toString("hex")
  d.run("DELETE FROM sessions WHERE expires_at <= datetime('now')")
  d.run(
    "INSERT INTO sessions (token, user_id, expires_at, mfa_verified) VALUES (?, ?, datetime('now', ?), ?)",
    token, userId, `+${dureeSession(mode)} minutes`, mode === "totp" ? 1 : 0,
  )
  return token
}

export function sessionCookie(token: string | null, mode: ModeSession = "password"): string {
  const base = `${SESSION_COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Lax`
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : ""
  return `${base}; Max-Age=${token ? dureeSession(mode) * 60 : 0}${secure}`
}

function readCookie(req: Request, name: string): string | undefined {
  return req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1)
}

export function lireSession(d: Db, token: string) {
  return d.get(
    `SELECT u.*, CASE WHEN s.totp_pending_expires_at > datetime('now') THEN s.totp_pending_secret END AS totp_pending_secret
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > datetime('now') AND u.actif = 1
       AND (u.totp_actif = 0 OR s.mfa_verified = 1)`,
    token,
  )
}

export function sessionDepuisJeton(d: Db, token: string | undefined): { user: SessionUser | null; token?: string } {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return { user: null }
  let row = lireSession(d, token)
  // Sur une réplique libSQL, une session créée par une autre instance peut ne pas
  // être encore rapatriée : synchroniser puis relire avant de la déclarer invalide.
  if (!row && synchroniserBase()) row = lireSession(d, token)
  return { user: row ? toSessionUser(row) : null, token }
}

// ── Routeur ─────────────────────────────────────────────────

export interface Ctx {
  req: Request
  url: URL
  db: Db
  params: Record<string, string>
  /** Corps JSON de la requête (objet vide si absent). */
  body: Record<string, any>
  /** Corps brut des requêtes JSON (nécessaire pour vérifier une signature). */
  raw: string
  /** Utilisateur connecté ; garanti non nul sauf pour les routes "public". */
  user: SessionUser
  token?: string
  staff: boolean
}

type Access = "public" | "auth" | "staff" | Role[]
type Handler = (c: Ctx) => unknown | Promise<unknown>

const routes: { method: string; chemin: string; pattern: RegExp; keys: string[]; access: Access; handler: Handler }[] = []

/** Déclare une route : `route("PATCH", "/dossiers/:numero", ["ADMIN"], handler)`. */
export function route(method: string, path: string, access: Access, handler: Handler) {
  const keys: string[] = []
  const pattern = new RegExp(
    "^" + path.replace(/:([a-zA-Z]+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$",
  )
  routes.push({ method, chemin: path, pattern, keys, access, handler })
}

export function audit(c: Ctx, action: string, detail: string, session?: string) {
  c.db.run(
    "INSERT INTO audit_log (user_id, acteur, action, detail, session) VALUES (?, ?, ?, ?, ?)",
    c.user?.id ?? null,
    c.user ? `${c.user.prenom} ${c.user.nom}`.trim() : "Système",
    action,
    detail,
    session ?? null,
  )
}

export function exiger(c: Ctx, roles: Role[]) {
  if (!roles.includes(c.user.role)) fail(403, "Votre rôle ne permet pas cette action.")
}

/** Bâtiment auquel l'utilisateur est cantonné : celui du concierge, `null` pour les rôles qui voient tout le parc. */
export function perimetre(c: Ctx): string | null {
  if (c.user.role !== "CONCIERGE") return null
  return c.user.batiment ?? fail(403, "Aucun bâtiment ne vous est affecté. Contactez l'administrateur.")
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  return Response.json(data, init)
}

export function cleReseau(req: Request): string {
  const entete = process.env.VERCEL ? "x-vercel-forwarded-for" : process.env.DCOU_TRUST_PROXY_IP === "1" ? "x-real-ip" : ""
  const ip = entete && req.headers.get(entete)?.trim()
  return ip && isIP(ip) ? ip : "partage"
}

async function lireCorps(req: Request, limite: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(req.headers.get("content-length")) > limite) fail(413, "Envoi trop volumineux.")
  if (!req.body) return new Uint8Array()
  const reader = req.body.getReader()
  const blocs: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > limite) {
        void reader.cancel().catch(() => {})
        fail(413, "Envoi trop volumineux.")
      }
      blocs.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return new Uint8Array(Buffer.concat(blocs, total))
}

export async function formulaire(req: Request, limite: number): Promise<FormData> {
  const type = req.headers.get("content-type") ?? ""
  if (!type.toLowerCase().startsWith("multipart/form-data;")) fail(400, "Envoi de fichier invalide.")
  const corps = await lireCorps(req, limite)
  return new Response(corps, { headers: { "Content-Type": type } }).formData()
    .catch(() => fail(400, "Envoi de fichier invalide."))
}

export async function handle(req: Request, segments: string[]): Promise<Response> {
  let path: string
  try {
    path = "/" + segments.map(decodeURIComponent).join("/")
  } catch {
    return json({ error: "Adresse invalide." }, { status: 400 })
  }
  let journal = "(route inconnue)"
  const debut = Date.now()
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID()
  let statut = 500
  try {
    const d = db()
    const candidates = routes.filter((r) => r.pattern.test(path))
    const match = candidates.find((r) => r.method === req.method)
    if (!match) {
      statut = candidates.length ? 405 : 404
      return json({ error: candidates.length ? "Méthode non autorisée" : "Ressource introuvable" }, { status: statut })
    }
    journal = match.chemin

    const { user, token } = sessionDepuisJeton(d, readCookie(req, SESSION_COOKIE))
    if (match.access !== "public") {
      if (!user) fail(401, "Veuillez vous connecter.")
      exigerSessionComplete(user, req.method, path)
      const allowed = match.access === "auth" ? user.role !== "SUPERADMIN" || path.startsWith("/auth/")
        : match.access === "staff" ? STAFF_ROLES.includes(user.role) : match.access.includes(user.role)
      if (!allowed) fail(403, "Votre rôle ne permet pas cette action.")
    }

    // Les requêtes qui modifient l'état doivent venir de notre propre origine (protection CSRF).
    if (req.method !== "GET" && path !== "/paiements/webhook") {
      const valeur = req.headers.get("origin") ?? req.headers.get("referer")
      const origine = valeur ? URL.parse(valeur)?.origin : null
      const attendue = process.env.DCOU_PUBLIC_ORIGIN ? URL.parse(process.env.DCOU_PUBLIC_ORIGIN)?.origin : new URL(req.url).origin
      if (!origine || origine !== attendue) fail(403, "Origine non autorisée.")
    }

    const values = match.pattern.exec(path)!.slice(1)
    const raw = req.headers.get("content-type")?.includes("application/json")
      ? new TextDecoder().decode(await lireCorps(req, 1024 * 1024))
      : ""
    let body: Record<string, any> = {}
    if (raw) {
      try {
        body = JSON.parse(raw) ?? {}
        if (typeof body !== "object" || Array.isArray(body)) fail(400, "Objet JSON attendu.")
      } catch {
        fail(400, "Corps de requête JSON invalide.")
      }
    }
    const c: Ctx = {
      req,
      url: new URL(req.url),
      db: d,
      params: Object.fromEntries(match.keys.map((k, i) => [k, values[i]])),
      body,
      raw,
      user: user as SessionUser,
      token,
      staff: !!user && STAFF_ROLES.includes(user.role),
    }
    const out = await match.handler(c)
    const reponse = out instanceof Response ? out : json(out ?? { ok: true })
    if (match.access !== "public") reponse.headers.set("Cache-Control", "private, no-store")
    statut = reponse.status
    return reponse
  } catch (e) {
    if (e instanceof HttpError) {
      statut = e.status
      return json({ error: e.message }, { status: e.status, headers: { "Cache-Control": "no-store" } })
    }
    console.error(`[api] ${req.method} ${journal}`, e)
    return json({ error: "Erreur interne du serveur." }, { status: 500 })
  } finally {
    log(statut >= 500 ? "error" : "info", "http_request", {
      requestId, method: req.method, path: journal, statut, dureeMs: Date.now() - debut,
    })
  }
}

// ── Validation et formatage ─────────────────────────────────

/** Chaîne obligatoire, nettoyée et bornée. */
export function str(value: unknown, label: string, max = 300): string {
  if (typeof value !== "string" || !value.trim()) fail(400, `Champ requis : ${label}.`)
  if (value.length > max) fail(400, `${label} : ${max} caractères maximum.`)
  return value.trim()
}

export function optStr(value: unknown, max = 300): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (!allowed.includes(value as T)) fail(400, `${label} invalide.`)
  return value as T
}

export function int(value: unknown, label: string, min: number, max: number): number {
  const n = Number(value)
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${label} doit être un entier entre ${min} et ${max}.`)
  return n
}

/** Les dates SQLite sont en UTC ("YYYY-MM-DD HH:MM:SS") ; Yaoundé est à UTC+1 toute l'année. */
function parse(sqlDate: string): Date {
  if (sqlDate.length === 10) return new Date(`${sqlDate}T12:00:00Z`)
  return new Date(sqlDate.includes("T") ? sqlDate : sqlDate.replace(" ", "T") + "Z")
}

const TZ = "Africa/Douala"

export function fmtDate(sqlDate: string | null | undefined): string {
  if (!sqlDate) return "—"
  return parse(sqlDate).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ })
}

export function fmtHeure(sqlDate: string): string {
  return parse(sqlDate).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TZ })
}
