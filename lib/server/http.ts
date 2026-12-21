import crypto from "node:crypto"
import { db, synchroniserBase, type Db } from "./db"
import { log } from "./observability"
import { STAFF_ROLES, type Role, type SessionUser } from "../types"

export const SESSION_COOKIE = "dcou_session"
const SESSION_DAYS = 7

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

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":")
  const expected = Buffer.from(hash, "hex")
  const actual = crypto.scryptSync(password, Buffer.from(salt, "hex"), expected.length)
  return crypto.timingSafeEqual(actual, expected)
}

export function initiales(prenom: string, nom: string): string {
  return `${prenom.trim()[0] ?? ""}${nom.trim()[0] ?? ""}`.toUpperCase() || "?"
}

export function toSessionUser(u: Record<string, any>): SessionUser {
  return {
    id: u.id,
    role: u.role,
    nom: u.nom,
    prenom: u.prenom,
    email: u.email,
    matricule: u.matricule ?? undefined,
    telephone: u.telephone ?? undefined,
    faculte: u.faculte ?? undefined,
    niveau: u.niveau ?? undefined,
    batiment: u.batiment ?? undefined,
    deuxFacteurs: !!u.totp_actif,
    initiales: initiales(u.prenom, u.nom),
  }
}

export function createSession(d: Db, userId: number): string {
  const token = crypto.randomBytes(32).toString("hex")
  d.run("DELETE FROM sessions WHERE expires_at < datetime('now')")
  d.run("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', ?))", token, userId, `+${SESSION_DAYS} days`)
  return token
}

export function sessionCookie(token: string | null): string {
  const base = `${SESSION_COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Lax`
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : ""
  return token ? `${base}; Max-Age=${SESSION_DAYS * 86400}${secure}` : `${base}; Max-Age=0${secure}`
}

function readCookie(req: Request, name: string): string | undefined {
  return req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1)
}

function currentUser(d: Db, req: Request): { user: SessionUser | null; token?: string } {
  const token = readCookie(req, SESSION_COOKIE)
  if (!token) return { user: null }
  const lire = () =>
    d.get(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now') AND u.actif = 1`,
      token,
    )
  let row = lire()
  // Sur une réplique libSQL, une session créée par une autre instance peut ne pas
  // être encore rapatriée : synchroniser puis relire avant de la déclarer invalide.
  if (!row && synchroniserBase()) row = lire()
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

const routes: { method: string; pattern: RegExp; keys: string[]; access: Access; handler: Handler }[] = []

/** Déclare une route : `route("PATCH", "/dossiers/:numero", ["ADMIN"], handler)`. */
export function route(method: string, path: string, access: Access, handler: Handler) {
  const keys: string[] = []
  const pattern = new RegExp(
    "^" + path.replace(/:([a-zA-Z]+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$",
  )
  routes.push({ method, pattern, keys, access, handler })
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

export async function handle(req: Request, segments: string[]): Promise<Response> {
  const path = "/" + segments.map(decodeURIComponent).join("/")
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

    const { user, token } = currentUser(d, req)
    if (match.access !== "public") {
      if (!user) fail(401, "Veuillez vous connecter.")
      const allowed =
        match.access === "auth" ||
        (match.access === "staff" ? STAFF_ROLES.includes(user.role) : match.access.includes(user.role))
      if (!allowed) fail(403, "Votre rôle ne permet pas cette action.")
    }

    // Les requêtes qui modifient l'état doivent venir de notre propre origine (protection CSRF).
    if (req.method !== "GET") {
      const origin = req.headers.get("origin")
      if (origin && new URL(origin).host !== req.headers.get("host")) fail(403, "Origine non autorisée.")
    }

    const values = match.pattern.exec(path)!.slice(1)
    const raw = req.headers.get("content-type")?.includes("application/json") ? await req.text() : ""
    let body: Record<string, any> = {}
    if (raw) {
      try {
        body = JSON.parse(raw) ?? {}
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
    statut = reponse.status
    return reponse
  } catch (e) {
    if (e instanceof HttpError) {
      statut = e.status
      return json({ error: e.message }, { status: e.status })
    }
    console.error(`[api] ${req.method} ${path}`, e)
    return json({ error: "Erreur interne du serveur." }, { status: 500 })
  } finally {
    log(statut >= 500 ? "error" : "info", "http_request", {
      requestId, method: req.method, path, statut, dureeMs: Date.now() - debut,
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
