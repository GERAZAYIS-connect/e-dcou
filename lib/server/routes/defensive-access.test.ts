import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import type { Role } from "../../types"
import type { Db } from "../db"
import { codeTotp } from "../totp"

const dir = mkdtempSync(path.join(tmpdir(), "dcou-access-"))
let db: Db
let handle: typeof import("../http").handle
let createSession: typeof import("../http").createSession
const sessions = new Map<number, string>()

beforeAll(async () => {
  vi.stubEnv("DCOU_DATA_DIR", dir)
  vi.stubEnv("DCOU_DATABASE_URL", "")
  vi.stubEnv("DCOU_DB_DRIVER", "")
  vi.stubEnv("DCOU_ADMIN_EMAIL", "")
  vi.stubEnv("DCOU_ADMIN_PASSWORD", "")
  const mod = await import("../http")
  handle = mod.handle
  createSession = mod.createSession
  db = (await import("../db")).db()
  await import("./core")
  await import("./p2")
  await import("./modules")
  await import("./pilotage")
})

afterAll(() => {
  ;(db as unknown as { raw?: { close: () => void } } | undefined)?.raw?.close()
  const state = globalThis as Record<string, unknown>
  delete state.__dcouDb
  delete state.__dcouSchema
  delete state.__dcouAdminFait
  vi.unstubAllEnvs()
  rmSync(dir, { recursive: true, force: true })
})

const compte = (role: Role) => db.get<{ id: number }>("SELECT id FROM users WHERE role = ? AND actif = 1 ORDER BY id", role)!.id
const resident = () => db.get<{ numero: string; user_id: number; batiment: string }>(
  `SELECT d.numero, d.user_id, ch.batiment FROM dossiers d JOIN chambres ch ON ch.numero = d.chambre
   JOIN users u ON u.id = d.user_id WHERE u.role = 'ETUDIANT' AND u.actif = 1
   AND EXISTS (SELECT 1 FROM users c WHERE c.role = 'CONCIERGE' AND c.actif = 1 AND c.batiment = ch.batiment)
   ORDER BY d.numero LIMIT 1`,
)!

async function call(id: number, method: string, route: string, body?: unknown) {
  const token = sessions.get(id) ?? createSession(db, id)
  sessions.set(id, token)
  const url = new URL(route, "http://localhost")
  const reponse = await handle(new Request(url, {
    method,
    headers: { cookie: `dcou_session=${token}`, "content-type": "application/json", origin: url.origin },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), url.pathname.slice(1).split("/"))
  return { status: reponse.status, data: await reponse.json() }
}

describe("session et double authentification du personnel en production", () => {
  it("limite la session d’inscription puis la remplace après validation du TOTP", async () => {
    const compteAdmin = compte("ADMIN")
    const { hashPassword } = await import("../http")
    const mdp = "Mdp de test personnalisé"
    const ancienHash = db.get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", compteAdmin)!.password_hash
    db.run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(mdp), compteAdmin)
    vi.stubEnv("NODE_ENV", "production")
    try {
      const requete = (route: string, method: string, cookie = "", body?: unknown) => handle(new Request(`https://test.local${route}`, {
        method, headers: { origin: "https://test.local", cookie, "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      }), route.slice(1).split("/"))
      const connexion = await requete("/auth/login", "POST", "", { identifiant: "d.abena@dcou.uy1.cm", motDePasse: mdp })
      expect(connexion.status).toBe(200)
      const session = connexion.headers.get("set-cookie")!.split(";")[0]
      expect((await requete("/parametres", "GET", session)).status).toBe(403)
      const setup = await requete("/auth/2fa/setup", "POST", session, { motDePasseActuel: mdp })
      expect(setup.status).toBe(200)
      const { secret } = await setup.json()
      const active = await requete("/auth/2fa/activer", "POST", session, { code: codeTotp(secret) })
      expect(active.status).toBe(200)
      const activeSession = active.headers.get("set-cookie")!.split(";")[0]
      expect(activeSession).not.toBe(session)
      expect((await requete("/parametres", "GET", session)).status).toBe(401)
      expect((await requete("/parametres", "GET", activeSession)).status).toBe(200)
      const change = await requete("/auth/me", "PATCH", activeSession, { motDePasse: "Nouveau mot de passe test", motDePasseActuel: mdp, codeActuel: codeTotp(secret) })
      expect(change.status).toBe(200)
      expect((await requete("/parametres", "GET", activeSession)).status).toBe(401)
    } finally {
      vi.stubEnv("NODE_ENV", "test")
      db.run("UPDATE users SET password_hash = ?, totp_actif = 0, totp_secret = NULL WHERE id = ?", ancienHash, compteAdmin)
      db.run("DELETE FROM sessions WHERE user_id = ?", compteAdmin)
      sessions.delete(compteAdmin)
    }
  })
})

describe("périmètres des services administratifs", () => {
  it("écarte la comptabilité et la commission des services résidentiels et des états des lieux", async () => {
    for (const role of ["COMPTABLE", "COMMISSION"] as const) {
      for (const route of ["/p2/besoins", "/p2/incidents", "/p2/colocations", "/p2/documents", "/etats-des-lieux"]) {
        expect((await call(compte(role), "GET", route)).status).toBe(403)
        expect((await call(compte(role), "POST", route, {})).status).toBe(403)
      }
    }
  })

  it("exige un dossier du bâtiment pour un concierge, y compris à la modification", async () => {
    const concierge = compte("CONCIERGE")
    const visiteur = { nom: "Visite de test", motif: "Accueil sans dossier" }
    const creation = await call(compte("ADMIN"), "POST", "/p2/visiteurs", visiteur)
    expect(creation.status).toBe(200)
    expect((await call(concierge, "POST", "/p2/visiteurs", visiteur)).status).toBe(403)
    expect((await call(concierge, "PATCH", `/p2/visiteurs/${creation.data.id}`)).status).toBe(403)
    const front = await call(concierge, "GET", "/p2/front-desk")
    expect(front.status).toBe(200)
    expect(front.data.visiteurs.some((x: { id: string }) => x.id === String(creation.data.id))).toBe(false)
  })

  it("attache uniquement le fichier du déposant et réserve la signature au titulaire", async () => {
    const r = resident()
    const admin = compte("ADMIN")
    const autre = db.get<{ id: number }>("SELECT id FROM users WHERE role = 'ETUDIANT' AND id <> ?", r.user_id)!.id
    db.run("INSERT INTO files (id, nom, mime, taille, chemin, owner_id) VALUES ('fichier-de-test', 'test.pdf', 'application/pdf', 1, 'absent.pdf', ?)", admin)
    const body = { dossier: r.numero, nom: "Attestation de test", type: "Attestation", fileId: "fichier-de-test" }
    expect((await call(r.user_id, "POST", "/p2/documents", body)).status).toBe(400)
    const document = await call(admin, "POST", "/p2/documents", body)
    expect(document.status).toBe(200)
    expect(document.data.nom).toBe(body.nom)
    const signature = `/p2/documents/${document.data.id}/signer`
    expect((await call(admin, "POST", signature)).status).toBe(403)
    expect((await call(autre, "POST", signature)).status).toBe(403)
    expect((await call(r.user_id, "POST", signature)).data).toMatchObject({ statut: "Signé", signature: expect.any(String) })
  })

  it("sépare la signature de l'étudiant de la contresignature de l'agent", async () => {
    const r = resident()
    const concierge = db.get<{ id: number }>("SELECT id FROM users WHERE role = 'CONCIERGE' AND batiment = ? AND actif = 1", r.batiment)!.id
    const preparation = await call(concierge, "POST", "/etats-des-lieux", {
      dossier: r.numero, type: "Entrée", elements: [{ cle: "porte", etat: "Bon" }],
    })
    expect(preparation.status).toBe(200)
    const route = `/etats-des-lieux/${preparation.data.id}`
    expect((await call(r.user_id, "PATCH", route, { action: "signer" })).data).toMatchObject({
      statut: "En attente de signature", signeEtudiantLe: expect.any(String),
    })
    expect((await call(concierge, "PATCH", route, { action: "signer" })).data).toMatchObject({
      statut: "Signé", signeEtudiantLe: expect.any(String), signeAgentLe: expect.any(String),
    })
  })

  it("enregistre une contestation sans changer les observations déjà signées", async () => {
    const r = resident()
    const admin = compte("ADMIN")
    const observations = "Constat d'origine"
    const preparation = await call(admin, "POST", "/etats-des-lieux", {
      dossier: r.numero, type: "Sortie", elements: [{ cle: "porte", etat: "Bon" }], observations,
    })
    expect(preparation.status).toBe(200)
    const route = `/etats-des-lieux/${preparation.data.id}`
    expect((await call(admin, "PATCH", route, { action: "signer" })).status).toBe(200)
    const contested = await call(r.user_id, "PATCH", route, { action: "contester", motif: "Écart constaté" })
    expect(contested.data).toMatchObject({
      statut: "Contesté", signeAgentLe: expect.any(String), observations: expect.stringContaining("Écart constaté"),
    })
    expect(db.get("SELECT observations FROM etats_des_lieux WHERE id = ?", preparation.data.id)?.observations).toBe(observations)
    expect((await call(r.user_id, "PATCH", route, { action: "signer" })).status).toBe(409)
  })

  it("réserve les contrôles à l'administration et fige le PV avec les votes de la session", async () => {
    const admin = compte("ADMIN")
    const commission = db.get<{ id: number }>(
      "SELECT u.id FROM users u JOIN commission_membres cm ON cm.user_id = u.id WHERE u.role = 'COMMISSION' AND u.actif = 1",
    )!.id
    const autre = db.get<{ id: number }>("SELECT id FROM commission_membres WHERE user_id <> ?", commission)!.id
    const sessionId = db.get<{ id: string }>("SELECT id FROM commission_sessions WHERE statut = 'En cours'")!.id
    const votes = db.all<{ dossier: string }>("SELECT DISTINCT dossier FROM votes WHERE session = ?", sessionId)
    expect((await call(commission, "PATCH", `/commission/membres/${autre}`, { presence: "Absent" })).status).toBe(403)
    expect((await call(commission, "PATCH", `/commission/sessions/${sessionId}`, { statut: "Clôturée" })).status).toBe(403)
    expect((await call(commission, "PUT", "/commission/criteres", { criteres: [] })).status).toBe(403)
    expect((await call(commission, "GET", "/commission/pv")).status).toBe(409)
    expect((await call(admin, "PATCH", `/commission/sessions/${sessionId}`, { statut: "Clôturée" })).status).toBe(200)
    const pv = await call(commission, "GET", `/commission/pv?session=${sessionId}`)
    expect(pv.status).toBe(200)
    expect(pv.data.donnees.session.id).toBe(sessionId)
    expect(new Set(pv.data.donnees.dossiers.map((x: { numero: string }) => x.numero))).toEqual(new Set(votes.map((x) => x.dossier)))
    const publicPv = db.get<{ payload: string }>("SELECT payload FROM documents_signes WHERE code = ?", pv.data.code)!
    expect(JSON.parse(publicPv.payload)).toMatchObject({ membres: [], dossiers: [], empreinte: expect.any(String) })
    db.run("UPDATE commission_membres SET presence = 'Absent'")
    expect((await call(commission, "GET", `/commission/pv?session=${sessionId}`)).data).toEqual(pv.data)
  })

  it("minimise le pilotage commission et protège les deux journaux", async () => {
    const commission = compte("COMMISSION")
    const gestion = compte("GESTIONNAIRE")
    expect((await call(commission, "GET", "/pilotage/rapports/nominatif")).status).toBe(403)
    expect((await call(commission, "GET", "/pilotage/rapports/recettes")).status).toBe(403)
    expect((await call(commission, "GET", "/pilotage/rapports/pv")).status).toBe(200)
    expect((await call(commission, "GET", "/pilotage/decisionnel")).data).toMatchObject({ recettesMensuelles: [], occupationBatiments: [] })
    expect((await call(gestion, "GET", "/pilotage/audit")).status).toBe(403)
    expect((await call(gestion, "GET", "/pilotage/securite")).status).toBe(403)
  })

  it("pseudonymise un dossier clos sans supprimer ses pièces et sans toucher un dossier actif ou financier", async () => {
    const admin = compte("ADMIN")
    const r = resident()
    for (const [numero, statut] of [["ancien-refuse", "Refusé"], ["ancien-payant", "Refusé"], ["ancien-actif", "En examen"]]) {
      db.run(
        `INSERT INTO dossiers (numero, user_id, nom, prenom, matricule, cite, type_chambre, statut,
           commission_statut, handicap, email, total, created_at)
         VALUES (?, ?, 'Échantillon', 'Étudiant', ?, 'Test', 'Commune', ?, ?, 1, 'sample@example.test', 5000, '2000-01-01')`,
        numero, r.user_id, `MAT-${numero}`, statut, statut,
      )
    }
    db.run("INSERT INTO charges (dossier, type, libelle, montant) VALUES ('ancien-payant', 'Caution', 'Test', 5000)")
    db.run("INSERT INTO files (id, nom, mime, taille, chemin, owner_id) VALUES ('fichier-conservé', 'test.pdf', 'application/pdf', 1, 'absent.pdf', ?)", r.user_id)
    db.run("INSERT INTO pieces (dossier, nom, file_id) VALUES ('ancien-refuse', 'Justificatif', 'fichier-conservé')")
    const reduction = await call(admin, "POST", "/pilotage/anonymiser", { confirmation: "ANONYMISER" })
    expect(reduction.status).toBe(200)
    expect(reduction.data).toMatchObject({ pseudonymises: 1, liensConserves: expect.any(Array) })
    expect(db.get("SELECT user_id, matricule, email, handicap, commission_statut FROM dossiers WHERE numero = 'ancien-refuse'")).toMatchObject({
      user_id: null, matricule: "ANON-ancien-refuse", email: null, handicap: 0, commission_statut: null,
    })
    expect(db.get("SELECT user_id FROM dossiers WHERE numero = 'ancien-payant'")?.user_id).toBe(r.user_id)
    expect(db.get("SELECT user_id FROM dossiers WHERE numero = 'ancien-actif'")?.user_id).toBe(r.user_id)
    expect(db.get("SELECT id FROM files WHERE id = 'fichier-conservé'")).toBeTruthy()
    expect(db.get("SELECT id FROM pieces WHERE dossier = 'ancien-refuse'")).toBeTruthy()
    expect((await call(admin, "POST", "/pilotage/anonymiser", { confirmation: "ANONYMISER" })).data.pseudonymises).toBe(0)
  })
})
