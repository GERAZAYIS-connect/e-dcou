// Authentification, fichiers, dossiers, chambres, paiements.

import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { UPLOAD_DIR } from "../db"
import {
  audit, cleReseau, createSession, exiger, exigerSessionComplete, fail, fmtDate, formulaire, hashPassword, int, json, lireSession, mfaObligatoire,
  oneOf, optStr, perimetre, route, sessionCookie, str, toSessionUser, verifyPassword, type Ctx, type ModeSession,
} from "../http"
import {
  addEvent, attribuerAuto, attribuerChambre, campagneEstOuverte, changerStatut, dateDuJour, getDossierRow, getParametres, listBatiments, listChambres, notifier,
  payeDe, toDossier, toTransaction, TXN_SELECT,
} from "../domain"
import { operateur, paymentProvider, simulationPaiementAutorisee, verifyWebhookSignature } from "../providers"
import { ImageDocumentInvalide, imagePourOcr, verifierPhotoIdentite } from "../images-documents"
import { analyserDocument, OcrIndisponible } from "../ocr"
import { analyserFichier } from "../antivirus"
import { anneeCampagne } from "../seed"
import { signerRecu, documentParCode, recuPayload, signatureValide, type RecuSignable } from "../signature"
import { limiter, reinitialiserLimite } from "../rate-limit"
import { genererSecretTotp, otpauthUrl, verifierTotp } from "../totp"
import { chiffrerFichier, dechiffrerFichier } from "../crypto-fichiers"
import { journaliserAcces } from "../acces"
import { calculateDynamicScore, estimerDistance } from "../../scoring"
import { ageDansLimites, ageRevolu, messageLimiteAge, parseDateNaissance } from "../../age"
import {
  ACCES, categoriesArchives, DEPARTEMENTS, INSTRUCTION, REGIONS,
  type CampagneInfo, type FicheLogementData, type OcrExtraction, type PaymentStoreState,
} from "../../types"

const COMPTA = ACCES.paiements

/** Refuse une date de naissance hors des bornes d'âge fixées par l'administration. */
function exigerAgeCite(dateNaissance: string, ageMin: number, ageMax: number) {
  if (!parseDateNaissance(dateNaissance)) fail(400, "Date de naissance invalide.")
  const age = ageRevolu(dateNaissance, dateDuJour())
  if (age === null) fail(400, "Date de naissance invalide.")
  if (age < 0) fail(400, "La date de naissance ne peut pas être dans le futur.")
  if (!ageDansLimites(age, ageMin, ageMax)) fail(400, messageLimiteAge(ageMin, ageMax))
}

// ── Authentification ────────────────────────────────────────

const FENETRE_AUTH = 600_000
const NO_STORE = { "Cache-Control": "no-store" }

function sessionReponse(c: Ctx, u: Record<string, any>, mode: ModeSession, revoquerToutes = false, ok = false) {
  if (revoquerToutes) c.db.run("DELETE FROM sessions WHERE user_id = ?", u.id)
  else if (c.token) c.db.run("DELETE FROM sessions WHERE token = ?", c.token)
  const token = createSession(c.db, u.id, mode)
  return json({ ...(ok ? { ok: true } : {}), user: toSessionUser(u) }, { headers: { ...NO_STORE, "Set-Cookie": sessionCookie(token, mode) } })
}

function codeTotpFourni(value: unknown): string {
  return typeof value === "string" && /^\d{6}$/.test(value) ? value : ""
}

function sessionPourModification(c: Ctx) {
  const u = c.token && lireSession(c.db, c.token)
  if (!u || u.id !== c.user.id) fail(401, "Veuillez vous connecter.")
  return u
}

function reauthentifier(c: Ctx, u: Record<string, any>) {
  const motDePasse = str(c.body.motDePasseActuel, "Mot de passe actuel")
  if (!verifyPassword(motDePasse, u.password_hash)) fail(403, "Le mot de passe actuel est incorrect.")
  if (u.totp_actif && !verifierTotp(u.totp_secret, codeTotpFourni(c.body.codeActuel)))
    fail(403, "Le code de votre application d’authentification actuelle est requis et doit être valide.")
}

// Même limite que l'on saisisse l'adresse email ou le matricule du même compte.
route("POST", "/auth/login", "public", (c) => {
  const identifiant = str(c.body.identifiant, "Identifiant").toLowerCase()
  const motDePasse = str(c.body.motDePasse, "Mot de passe")
  limiter(c.db, `login:reseau:${cleReseau(c.req)}`, 120, FENETRE_AUTH)
  const compte = c.db.get("SELECT id, actif, password_hash FROM users WHERE email = ? OR matricule = ?", identifiant, identifiant.toUpperCase())
  const cle = compte ? `login:compte:${compte.id}` : `login:identifiant:${identifiant}`
  limiter(c.db, cle, 5, FENETRE_AUTH)

  if (!compte || !compte.actif || !verifyPassword(motDePasse, compte.password_hash))
    fail(401, "Identifiant ou mot de passe incorrect.")
  return c.db.tx(() => {
    const u = c.db.get("SELECT * FROM users WHERE id = ? AND actif = 1 AND password_hash = ?", compte.id, compte.password_hash)
    if (!u) fail(401, "Identifiant ou mot de passe incorrect.")
    if (u.totp_actif) {
      if (!c.body.code) fail(401, "Code de vérification à deux facteurs requis.")
      if (!verifierTotp(u.totp_secret, codeTotpFourni(c.body.code))) fail(401, "Code de vérification invalide.")
    }
    reinitialiserLimite(c.db, cle)
    return sessionReponse(c, u, u.totp_actif ? "totp" : mfaObligatoire(u.role) ? "enrolement" : "password")
  })
})

route("POST", "/auth/register", "public", (c) => {
  const ip = cleReseau(c.req)
  limiter(c.db, `register:${ip}`, 10, 3_600_000)
  const nom = str(c.body.nom, "Nom", 80)
  const prenom = str(c.body.prenom, "Prénom", 80)
  const email = str(c.body.email, "Email", 120).toLowerCase()
  const matricule = str(c.body.matricule, "Matricule", 20).toUpperCase().replace(/\s+/g, "")
  const telephone = str(c.body.telephone, "Téléphone", 30)
  const dateNaissance = str(c.body.dateNaissance, "Date de naissance", 10)
  const motDePasse = str(c.body.motDePasse, "Mot de passe", 200)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "Adresse email invalide.")
  const { ageMin, ageMax } = getParametres(c.db).campagne
  exigerAgeCite(dateNaissance, ageMin, ageMax)
  // Chaque faculté ou école de l'université a son propre format : on ne contrôle que les caractères et la longueur.
  if (!/^[A-Z0-9][A-Z0-9/-]{3,19}$/.test(matricule)) fail(400, "Matricule invalide : 4 à 20 caractères, lettres, chiffres, tiret ou barre oblique.")
  if (motDePasse.length < 8) fail(400, "Le mot de passe doit contenir au moins 8 caractères.")
  return c.db.tx(() => {
    if (c.db.get("SELECT 1 FROM users WHERE email = ? OR matricule = ?", email, matricule))
      fail(409, "Un compte existe déjà avec cet email ou ce matricule.")
    const id = Number(c.db.run(
      "INSERT INTO users (role, nom, prenom, email, matricule, telephone, date_naissance, password_hash) VALUES ('ETUDIANT', ?, ?, ?, ?, ?, ?, ?)",
      nom, prenom, email, matricule, telephone, dateNaissance, hashPassword(motDePasse),
    ).lastInsertRowid)
    return sessionReponse(c, c.db.get("SELECT * FROM users WHERE id = ?", id)!, "password")
  })
})

route("POST", "/auth/logout", "public", (c) => {
  if (c.token) c.db.run("DELETE FROM sessions WHERE token = ?", c.token)
  return json({ ok: true }, { headers: { ...NO_STORE, "Set-Cookie": sessionCookie(null) } })
})

route("GET", "/auth/me", "public", (c) => json({ user: c.user ?? null }, { headers: NO_STORE }))

route("GET", "/health", "public", (c) => {
  c.db.get("SELECT 1")
  return { ok: true, service: "dcou-digital-platform" }
})

route("PATCH", "/auth/me", "auth", (c) => {
  const mdp = c.body.motDePasse === undefined ? undefined : str(c.body.motDePasse, "Nouveau mot de passe", 200)
  const cle = `reauth:${c.user.id}`
  if (mdp !== undefined) {
    if (mdp.length < 8) fail(400, "Le mot de passe doit contenir au moins 8 caractères.")
    limiter(c.db, cle, 5, FENETRE_AUTH)
  }
  return c.db.tx(() => {
    const u = sessionPourModification(c)
    exigerSessionComplete(toSessionUser(u), "PATCH", "/auth/me")
    if (mdp !== undefined) reauthentifier(c, u)
    const nom = optStr(c.body.nom, 80) ?? u.nom
    const prenom = optStr(c.body.prenom, 80) ?? u.prenom
    const telephone = c.body.telephone === undefined ? u.telephone : optStr(c.body.telephone, 30)
    c.db.run("UPDATE users SET nom = ?, prenom = ?, telephone = ? WHERE id = ?", nom, prenom, telephone, u.id)
    const profil = { ...u, nom, prenom, telephone }
    if (mdp === undefined) return json({ user: toSessionUser(profil) }, { headers: NO_STORE })
    c.db.run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(mdp), u.id)
    reinitialiserLimite(c.db, cle)
    audit(c, "Mot de passe modifié", "Sessions précédentes révoquées")
    return sessionReponse(c, profil, u.totp_actif ? "totp" : "password", true)
  })
})

// ── Double authentification TOTP ────────────────────────────

route("POST", "/auth/2fa/setup", "auth", (c) => {
  const cle = `reauth:${c.user.id}`
  limiter(c.db, `2fa-setup:${c.user.id}`, 8, 3_600_000)
  limiter(c.db, cle, 5, FENETRE_AUTH)
  return c.db.tx(() => {
    const u = sessionPourModification(c)
    reauthentifier(c, u)
    const secret = genererSecretTotp()
    c.db.run(
      "UPDATE sessions SET totp_pending_secret = ?, totp_pending_expires_at = datetime('now', '+10 minutes') WHERE token = ?",
      secret, c.token!,
    )
    reinitialiserLimite(c.db, cle)
    audit(c, "Configuration TOTP commencée", u.totp_actif ? "Remplacement d’une application" : "Première inscription")
    return json({ secret, otpauthUrl: otpauthUrl(secret, u.email) }, { headers: NO_STORE })
  })
})

route("POST", "/auth/2fa/activer", "auth", (c) => {
  const cle = `2fa-activation:${c.user.id}`
  limiter(c.db, cle, 8, FENETRE_AUTH)
  return c.db.tx(() => {
    const u = sessionPourModification(c)
    if (!u.totp_pending_secret) fail(409, "Aucune configuration en cours ou elle a expiré. Recommencez la configuration.")
    if (!verifierTotp(u.totp_pending_secret, codeTotpFourni(c.body.code)))
      fail(400, "Code de la nouvelle application invalide ou expiré.")
    c.db.run("UPDATE users SET totp_actif = 1, totp_secret = ? WHERE id = ?", u.totp_pending_secret, u.id)
    reinitialiserLimite(c.db, cle)
    audit(c, u.totp_actif ? "Application TOTP remplacée" : "Double authentification activée", "Sessions précédentes révoquées")
    return sessionReponse(c, { ...u, totp_actif: 1 }, "totp", true, true)
  })
})

route("POST", "/auth/2fa/desactiver", "auth", (c) => {
  const cle = `reauth:${c.user.id}`
  limiter(c.db, cle, 5, FENETRE_AUTH)
  return c.db.tx(() => {
    const u = sessionPourModification(c)
    if (mfaObligatoire(u.role)) fail(403, "Le personnel doit conserver la double authentification. Vous pouvez remplacer votre application.")
    if (!u.totp_actif) fail(409, "La double authentification n’est pas activée.")
    reauthentifier(c, u)
    c.db.run("UPDATE users SET totp_actif = 0, totp_secret = NULL WHERE id = ?", u.id)
    reinitialiserLimite(c.db, cle)
    audit(c, "Double authentification désactivée", "Sessions précédentes révoquées")
    return sessionReponse(c, { ...u, totp_actif: 0 }, "password", true, true)
  })
})

// ── Fichiers ────────────────────────────────────────────────

const typesAcceptes: Record<string, { mime: string; magic?: number[] }> = {
  ".pdf": { mime: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46] },
  ".jpg": { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  ".jpeg": { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  ".png": { mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  ".docx": { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", magic: [0x50, 0x4b] },
  ".xlsx": { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", magic: [0x50, 0x4b] },
}
const TAILLE_MAX = 10 * 1024 * 1024
export const TAILLE_FORMULAIRE_FICHIER = TAILLE_MAX + 64 * 1024
const PHOTO_4X4 = "02 photos 4×4"

/** Contrôle (extension, taille, signature binaire) puis enregistre le fichier hors de la racine web. */
export async function enregistrerFichier(c: Ctx, file: unknown, photoIdentite = false): Promise<{ id: string; nom: string; taille: number; ext: string; avertissement?: string }> {
  limiter(c.db, `fichiers:${c.user.id}`, 60, 3_600_000)
  if (!(file instanceof File)) fail(400, "Aucun fichier reçu.")
  const ext = path.extname(file.name).toLowerCase()
  const type = typesAcceptes[ext]
  if (!type) fail(400, "Format non accepté (PDF, JPG, PNG, DOCX, XLSX).")
  if (file.size === 0 || file.size > TAILLE_MAX) fail(400, "Fichier vide ou trop volumineux (10 Mo maximum).")
  let data: Buffer = Buffer.from(await file.arrayBuffer())
  if (type.magic && !type.magic.every((b, i) => data[i] === b)) fail(400, "Le contenu du fichier ne correspond pas à son extension.")
  const securite = await analyserFichier(data)
  if (securite === "detecte") fail(400, "L’analyse de sécurité a refusé le fichier.")
  if (securite === "indisponible") fail(503, "L’analyse de sécurité est indisponible. Réessayez plus tard.")
  let avertissement: string | undefined
  if (photoIdentite) {
    if (!type.mime.startsWith("image/")) fail(400, "La photo 4 × 4 doit être au format JPG ou PNG.")
    try {
      const photo = await verifierPhotoIdentite(data, ext)
      data = photo.fichier
      avertissement = photo.avertissement
    } catch (e) {
      if (e instanceof ImageDocumentInvalide) fail(400, e.message)
      throw e
    }
  }

  const id = crypto.randomUUID()
  fs.mkdirSync(UPLOAD_DIR, { recursive: true, mode: 0o700 })
  const chemin = path.join(UPLOAD_DIR, id + ext)
  const nom = Array.from(path.basename(file.name).replace(/[\p{Cc}\p{Cf}]/gu, "") || `document${ext}`).slice(0, 120).join("")
  try {
    fs.writeFileSync(chemin, chiffrerFichier(c.db, data), { mode: 0o600 })
    c.db.run("INSERT INTO files (id, nom, mime, taille, chemin, owner_id, photo_identite) VALUES (?, ?, ?, ?, ?, ?, ?)", id, nom, type.mime, data.length, id + ext, c.user.id, photoIdentite ? 1 : 0)
  } catch (e) {
    fs.rmSync(chemin, { force: true })
    throw e
  }
  return { id, nom, taille: data.length, ext, avertissement }
}

route("POST", "/files", "auth", async (c) => {
  const form = await formulaire(c.req, TAILLE_FORMULAIRE_FICHIER)
  const usage = form.get("usage")
  if (usage !== null && usage !== "photo-identite") fail(400, "Usage du fichier non reconnu.")
  const f = await enregistrerFichier(c, form.get("file"), usage === "photo-identite")
  return { id: f.id, nom: f.nom, avertissement: f.avertissement }
})

/** Un fichier n'est lisible que par son auteur et par les rôles qui traitent l'objet auquel il est rattaché. */
function fichierLisible(c: Ctx, f: Record<string, any>): boolean {
  const { role } = c.user
  if (f.owner_id === c.user.id || role === "ADMIN") return true
  const pieces = c.db.all(
    `SELECT p.nom, d.user_id AS dossier_user_id, d.commission_statut,
       (SELECT ch.batiment FROM dossiers dd JOIN chambres ch ON ch.numero = dd.chambre WHERE dd.numero = p.dossier) AS batiment
     FROM pieces p JOIN dossiers d ON d.numero = p.dossier WHERE p.file_id = ?`,
    f.id,
  )
  if (pieces.some((piece) => {
    if (role === "GESTIONNAIRE") return true
    if (role === "COMMISSION") return piece.commission_statut !== null
    if (String(piece.nom).toLocaleLowerCase("fr") !== PHOTO_4X4 || !String(f.mime).startsWith("image/")) return false
    return role === "COMPTABLE" || (role === "CONCIERGE" && !!piece.batiment && piece.batiment === c.user.batiment)
  })) return true
  const coffre = c.db.all(`SELECT d.user_id, ch.batiment FROM documents_coffre dc
    JOIN dossiers d ON d.numero = dc.dossier LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE dc.file_id = ?`, f.id)
  if (coffre.some((doc) => role === "GESTIONNAIRE" || (role === "ETUDIANT" && doc.user_id === c.user.id)
    || (role === "CONCIERGE" && !!doc.batiment && doc.batiment === c.user.batiment))) return true
  const archives = c.db.all<{ categorie: string }>("SELECT categorie FROM archives WHERE file_id = ?", f.id)
  if (archives.some((a) => categoriesArchives(role).includes(a.categorie))) return true
  const ticket = c.db.get<{ cite: string }>("SELECT cite FROM tickets WHERE photo_id = ?", f.id)
  if (ticket) return role === "GESTIONNAIRE" || (role === "CONCIERGE" && ticket.cite === `Bâtiment ${c.user.batiment}`)
  return false
}

route("GET", "/files/:id", "auth", (c) => {
  const f = c.db.get("SELECT * FROM files WHERE id = ?", c.params.id)
  if (!f || !fichierLisible(c, f)) fail(404, "Fichier introuvable.")
  journaliserAcces(c, "lecture", "fichier", f.nom)
  const data = dechiffrerFichier(c.db, fs.readFileSync(path.join(UPLOAD_DIR, f.chemin)))
  const disposition = !String(f.mime).startsWith("image/") || c.url.searchParams.has("download") ? "attachment" : "inline"
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": f.mime,
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(f.nom).replace(/[!'()*]/g, (ch) => `%${ch.charCodeAt(0).toString(16)}`)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  })
})

route("POST", "/ocr", ["ETUDIANT"], async (c): Promise<OcrExtraction> => {
  if (!getParametres(c.db).options.validationOcr) fail(409, "La lecture automatique n’est pas activée pour cette campagne.")
  limiter(c.db, `ocr:${c.user.id}`, 12, 3_600_000)
  let data: Buffer
  if (c.req.headers.get("content-type")?.startsWith("multipart/form-data")) {
    const scan = (await formulaire(c.req, TAILLE_FORMULAIRE_FICHIER)).get("file")
    if (!(scan instanceof File) || scan.size === 0 || scan.size > TAILLE_MAX) fail(400, "Ajoutez une image JPG ou PNG (10 Mo maximum).")
    data = Buffer.from(await scan.arrayBuffer())
  } else {
    const f = c.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ?", str(c.body.fileId, "Fichier"), c.user.id)
    if (!f) fail(404, "Fichier introuvable.")
    data = dechiffrerFichier(c.db, fs.readFileSync(path.join(UPLOAD_DIR, f.chemin)))
  }
  try {
    return await analyserDocument(await imagePourOcr(data))
  } catch (e) {
    if (e instanceof ImageDocumentInvalide) fail(400, e.message)
    if (e instanceof OcrIndisponible) fail(503, e.message)
    throw e
  }
})

// ── Campagne ────────────────────────────────────────────────

route("GET", "/acces-cite", "public", (c) => {
  const { ageMin, ageMax } = getParametres(c.db).campagne
  return { ageMin, ageMax }
})

route("GET", "/campagne", "auth", (c) => {
  const p = getParametres(c.db)
  const cites = new Map<string, { nom: string; batiments: string[]; places: number }>()
  for (const b of listBatiments(c.db)) {
    const x = cites.get(b.cite) ?? { nom: b.cite, batiments: [], places: 0 }
    x.batiments.push(b.code)
    x.places += Math.max(0, b.total - b.occupe)
    cites.set(b.cite, x)
  }
  const info: CampagneInfo = {
    etablissements: p.etablissements,
    maquette3d: p.options.maquette3d,
    validationOcr: p.options.validationOcr,
    paiementMomo: p.options.paiementMomo,
    annee: p.campagne.annee,
    depotOuvert: campagneEstOuverte(p.campagne),
    dateDebut: fmtDate(p.campagne.dateDebut),
    dateFin: fmtDate(p.campagne.dateFin),
    ageMin: p.campagne.ageMin,
    ageMax: p.campagne.ageMax,
    tarifs: p.tarifs,
    cites: [...cites.values()],
  }
  return info
})

// ── Dossiers ────────────────────────────────────────────────

function dossierAccessible(c: Ctx, numero: string) {
  const r = getDossierRow(c.db, numero)
  // 404 plutôt que 403 : ne pas révéler l'existence d'un dossier hors du périmètre de l'utilisateur.
  const visible = !c.staff
    ? r.user_id === c.user.id
    : ACCES.dossiers.includes(c.user.role) && (c.user.role !== "COMMISSION" || r.commission_statut !== null)
  if (!visible) fail(404, `Dossier ${numero} introuvable.`)
  return r
}

route("GET", "/dossiers", "auth", (c) => {
  if (c.staff) exiger(c, ACCES.dossiers)
  const rows = !c.staff
    ? c.db.all("SELECT * FROM dossiers WHERE user_id = ? ORDER BY created_at DESC, numero DESC", c.user.id)
    : c.user.role === "COMMISSION"
      ? // La commission ne reçoit que les dossiers qui lui ont été transmis.
        c.db.all("SELECT * FROM dossiers WHERE commission_statut IS NOT NULL ORDER BY created_at DESC, numero DESC")
      : c.db.all("SELECT * FROM dossiers ORDER BY created_at DESC, numero DESC")
  return rows.map((r) => toDossier(c.db, r))
})

route("GET", "/dossiers/:numero", "auth", (c) => {
  const d = dossierAccessible(c, c.params.numero)
  journaliserAcces(c, "lecture", "dossier", d.numero)
  return toDossier(c.db, d)
})

route("POST", "/dossiers", ["ETUDIANT"], (c) => {
  const p = getParametres(c.db)
  if (!p.campagne.depotOuvert) fail(409, "Le dépôt des dossiers est fermé pour cette campagne.")
  if (!campagneEstOuverte(p.campagne))
    fail(409, `Le dépôt est fermé : la campagne se déroule du ${fmtDate(p.campagne.dateDebut)} au ${fmtDate(p.campagne.dateFin)}.`)
  if (c.db.get("SELECT 1 FROM dossiers WHERE user_id = ? AND annee = ? AND statut <> 'Refusé'", c.user.id, p.campagne.annee))
    fail(409, "Vous avez déjà un dossier en cours pour cette campagne.")

  const b = c.body
  const typeChambre = oneOf(b.typeChambre, ["Commune", "Individuelle"] as const, "Type de chambre")
  const cite = str(b.cite, "Cité souhaitée")
  if (!c.db.get("SELECT 1 FROM batiments WHERE cite = ?", cite)) fail(400, "Cité inconnue.")
  const nom = str(b.nom, "Nom", 80)
  const prenom = str(b.prenom, "Prénom", 80)
  const niveau = str(b.niveau, "Niveau", 40)
  const faculte = oneOf(b.faculte, p.etablissements, "Établissement")
  const adresse = optStr(b.adresseFamille)
  const lieu = optStr(b.lieuNaissance, 80)
  const dateNaissance = str(b.dateNaissance, "Date de naissance", 30)
  exigerAgeCite(dateNaissance, p.campagne.ageMin, p.campagne.ageMax)
  if (c.user.dateNaissance && JSON.stringify(parseDateNaissance(dateNaissance)) !== JSON.stringify(parseDateNaissance(c.user.dateNaissance)))
    fail(400, "La date de naissance doit correspondre à celle du compte.")
  const typeEtudiant = b.typeEtudiant === "ancien" ? "ancien" : "nouveau"
  const saisies: unknown[] = Array.isArray(b.pieces) ? b.pieces : []
  if (saisies.length > 20) fail(400, "Trop de pièces jointes.")
  const pieces = saisies.map((valeur) => {
    if (!valeur || typeof valeur !== "object") fail(400, "Pièce jointe invalide.")
    const x = valeur as Record<string, unknown>
    const nom = str(x.nom, "Pièce", 120)
    const fileId = str(x.fileId, "Identifiant du fichier", 40)
    const f = c.db.get<{ nom: string; photo_identite: number }>("SELECT nom, photo_identite FROM files WHERE id = ? AND owner_id = ?", fileId, c.user.id)
    if (!f) fail(400, `Fichier invalide pour « ${nom} ».`)
    if (nom.toLocaleLowerCase("fr") === PHOTO_4X4 && !f.photo_identite) fail(400, "Importez la photo depuis la rubrique 4 × 4 pour la faire vérifier.")
    return { nom, fichier: f.nom, fileId }
  })
  // La fiche de logement est produite par la plateforme : restent la CNI, l'acte de naissance, le reçu et les photos.
  const requises = [
    "Carte Nationale d'Identité",
    "Acte de naissance",
    PHOTO_4X4,
    typeEtudiant === "ancien" ? "Reçu des droits universitaires (anciens)" : "Reçu de préinscription (nouveaux)",
  ]
  const nomsPieces = new Set<string>()
  const idsPieces = new Set<string>()
  for (const x of pieces) {
    const cle = x.nom.toLocaleLowerCase("fr")
    if (nomsPieces.has(cle)) fail(400, `La pièce « ${x.nom} » est fournie en double.`)
    if (idsPieces.has(x.fileId)) fail(400, "Chaque pièce doit avoir son propre fichier.")
    nomsPieces.add(cle)
    idsPieces.add(x.fileId)
  }
  const manquantes = requises.filter((nom) => !nomsPieces.has(nom.toLocaleLowerCase("fr")))
  if (manquantes.length) fail(400, `Pièces justificatives obligatoires manquantes : ${manquantes.join(", ")}.`)

  // Rubriques de la fiche de logement officielle.
  const s = b.fiche ?? {}
  const txt = (v: unknown, max = 120) => optStr(v, max) ?? ""
  if (s.declaration !== true) fail(400, "Vous devez déclarer sur l'honneur l'exactitude des informations saisies.")
  if (s.engagement !== true) fail(400, "Vous devez lire et approuver l'engagement de respecter le Règlement Intérieur.")
  const dejaHabite = s.dejaHabite === true
  const region = oneOf(s.regionOrigine, [...REGIONS, "Hors Cameroun"], "Région d'origine")
  const fiche: FicheLogementData = {
    sexe: oneOf(s.sexe, ["MASCULIN", "FÉMININ"] as const, "Sexe"),
    residenceActuelle: str(s.residenceActuelle, "Résidence actuelle", 120),
    nationalite: str(s.nationalite, "Nationalité", 60),
    regionOrigine: region,
    // Le département se choisit dans la liste de la région ; sans objet pour un étudiant étranger.
    departementOrigine: region === "Hors Cameroun" ? "" : oneOf(s.departementOrigine, DEPARTEMENTS[region], "Département d'origine"),
    filiere: str(s.filiere, "Filière", 120),
    classeReprise: txt(s.classeReprise, 40),
    dejaHabite,
    premiereAnnee: dejaHabite ? str(s.premiereAnnee, "Première année en cité", 4) : "",
    derniereAnnee: dejaHabite ? str(s.derniereAnnee, "Dernière année en cité", 4) : "",
    nomPere: txt(s.nomPere),
    professionPere: txt(s.professionPere),
    nomMere: txt(s.nomMere),
    professionMere: txt(s.professionMere),
    correspondant: str(s.correspondant, "Correspondant à Yaoundé", 120),
    telephoneCorrespondant: str(s.telephoneCorrespondant, "Téléphone du correspondant", 30),
    villeCorrespondant: txt(s.villeCorrespondant),
    sport: s.sport === true,
    art: s.art === true,
    engagementLe: fmtDate(new Date().toISOString()),
  }
  const handicap = b.handicap === true

  const { km, ville } = estimerDistance(adresse ?? undefined, lieu ?? undefined)
  const boursier = b.boursier === true
  const criteres = c.db.all("SELECT * FROM commission_criteres").map((x) => ({ id: String(x.id), cle: x.cle, critere: x.critere, poids: x.poids, actif: !!x.actif }))
  const score = calculateDynamicScore({ boursier, distanceKm: km, handicap, niveau }, criteres)

  return c.db.tx(() => {
    const annee = p.campagne.annee.match(/\d{4}/)?.[0] ?? anneeCampagne()
    const dernier = c.db.get<{ n: number }>("SELECT COALESCE(MAX(CAST(substr(numero, -5) AS INTEGER)), 0) AS n FROM dossiers WHERE numero LIKE ?", `DCOU-${annee}-%`)!.n
    const numero = `DCOU-${annee}-${String(dernier + 1).padStart(5, "0")}`
    c.db.run(
      `INSERT INTO dossiers (numero, user_id, nom, prenom, matricule, cite, type_chambre, score, telephone, email, date_naissance,
         lieu_naissance, faculte, niveau, annee, adresse, boursier, type_etudiant, distance_km, ville, total, handicap, fiche)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      numero, c.user.id, nom, prenom, c.user.matricule ?? str(b.matricule, "Matricule", 20), cite, typeChambre, score,
      optStr(b.telephone, 30), optStr(b.email, 120), dateNaissance, lieu, faculte, niveau, p.campagne.annee,
      adresse, boursier ? 1 : 0, typeEtudiant, km, ville, p.tarifs[typeChambre], handicap ? 1 : 0, JSON.stringify(fiche),
    )
    for (const x of pieces) c.db.run("INSERT INTO pieces (dossier, nom, fichier, file_id) VALUES (?, ?, ?, ?)", numero, x.nom, x.fichier, x.fileId)
    addEvent(c.db, numero, "Dépôt du dossier numérique", `Fiche de logement remplie et engagement approuvé en ligne — ${pieces.length} pièce(s) jointe(s)`, "soumission")
    c.db.run("UPDATE users SET faculte = ?, niveau = ?, date_naissance = COALESCE(NULLIF(date_naissance, ''), ?) WHERE id = ?", faculte, niveau, dateNaissance, c.user.id)
    notifier(c.db, c.user.id, "statut", `Dossier ${numero} enregistré`, "Votre demande de logement a bien été transmise à la DCOU.", "Statut dossier")
    audit(c, "Dossier déposé", `${numero} — ${prenom} ${nom}`)
    return toDossier(c.db, getDossierRow(c.db, numero))
  })
})

route("PATCH", "/dossiers/:numero", INSTRUCTION, (c) => {
  const { numero } = c.params
  getDossierRow(c.db, numero)
  c.db.tx(() => {
    if (c.body.note !== undefined) {
      addEvent(c.db, numero, "Note administrative", `${str(c.body.note, "Note", 1000)} — ${c.user.prenom} ${c.user.nom}`, "examen")
      audit(c, "Note ajoutée", numero)
    }
    if (c.body.statut !== undefined) {
      const statut = oneOf(c.body.statut, ["Soumis", "En examen", "Retenu", "Refusé"] as const, "Statut")
      if (statut === "Retenu") fail(409, "Seule la commission peut retenir un dossier lors d’une délibération.")
      const motif = statut === "Refusé" ? str(c.body.reason, "Motif du refus", 500) : (optStr(c.body.reason, 500) ?? "Action de l'administration DCOU")
      changerStatut(c.db, numero, statut, motif)
      audit(c, `Dossier ${statut.toLowerCase()}`, `${numero} — ${motif}`)
    }
  })
  return toDossier(c.db, getDossierRow(c.db, numero))
})

// Réattribution manuelle : l'agent choisit lui-même la chambre (changement, cas particulier).
route("POST", "/dossiers/:numero/attribuer", INSTRUCTION, (c) => {
  const { numero } = c.params
  const cible = str(c.body.chambre, "Chambre", 10)
  return c.db.tx(() => {
    const { precedente } = attribuerChambre(c.db, numero, cible, `par ${c.user.prenom} ${c.user.nom}`)
    audit(c, "Chambre attribuée", `${numero} → ${cible}${precedente ? ` (précédemment ${precedente})` : ""}`)
    return toDossier(c.db, getDossierRow(c.db, numero))
  })
})

// Passe sur la liste d'attente : les dossiers retenus sans chambre sont servis par score décroissant.
route("POST", "/dossiers/attribution-auto", INSTRUCTION, (c) =>
  c.db.tx(() => {
    const attente = c.db.all<{ numero: string }>("SELECT numero FROM dossiers WHERE statut = 'Retenu' AND chambre IS NULL ORDER BY score DESC, created_at, numero")
    const attribues = attente.filter((x) => attribuerAuto(c.db, x.numero)).length
    audit(c, "Attribution automatique", `${attribues} chambre(s) attribuée(s), ${attente.length - attribues} dossier(s) en liste d'attente`)
    return { attribues, enAttente: attente.length - attribues }
  }),
)

route("POST", "/dossiers/:numero/liberer", INSTRUCTION, (c) => {
  const { numero } = c.params
  const r = getDossierRow(c.db, numero)
  if (!r.chambre) fail(409, "Ce dossier n'a pas de chambre attribuée.")
  c.db.tx(() => {
    c.db.run("UPDATE dossiers SET chambre = NULL, statut = 'Retenu' WHERE numero = ?", numero)
    c.db.run("UPDATE renouvellements SET statut = 'Libéré' WHERE dossier = ?", numero)
    addEvent(c.db, numero, `Chambre ${r.chambre} libérée`, `Par ${c.user.prenom} ${c.user.nom}`, "attribution")
    notifier(c.db, r.user_id, "statut", `Chambre ${r.chambre} libérée`, "Votre attribution de chambre a été retirée par la DCOU.", "Statut dossier")
    audit(c, "Chambre libérée", `${numero} — ${r.chambre}`)
  })
  return toDossier(c.db, getDossierRow(c.db, numero))
})

route("POST", "/dossiers/:numero/pieces", "auth", (c) => {
  const r = dossierAccessible(c, c.params.numero)
  if (c.staff) exiger(c, INSTRUCTION)
  if (!c.staff && r.statut === "Attribué") fail(409, "Un dossier attribué n'accepte plus de nouvelles pièces.")
  const nom = str(c.body.nom, "Intitulé de la pièce", 120)
  const fileId = str(c.body.fileId, "Identifiant du fichier", 40)
  const fichier = c.db.get<{ nom: string; photo_identite: number }>("SELECT nom, photo_identite FROM files WHERE id = ? AND owner_id = ?", fileId, c.user.id)
  if (!fichier) fail(400, "Fichier invalide.")
  if (nom.toLocaleLowerCase("fr") === PHOTO_4X4 && !fichier.photo_identite) fail(400, "Importez une photo 4 × 4 vérifiée.")
  return c.db.tx(() => {
    const existante = c.db.all<{ nom: string; statut: string }>("SELECT nom, statut FROM pieces WHERE dossier = ?", r.numero)
      .find((piece) => piece.nom.toLocaleLowerCase("fr") === nom.toLocaleLowerCase("fr"))
    if (existante && existante.statut !== "Refusé") fail(409, "Une pièce porte déjà cet intitulé.")
    if (existante) c.db.run("UPDATE pieces SET fichier = ?, file_id = ?, statut = 'En attente' WHERE dossier = ? AND nom = ?", fichier.nom, fileId, r.numero, existante.nom)
    else c.db.run("INSERT INTO pieces (dossier, nom, fichier, file_id) VALUES (?, ?, ?, ?)", r.numero, nom, fichier.nom, fileId)
    addEvent(c.db, r.numero, `${existante ? "Remplacement" : "Ajout"} du document « ${nom} »`, "Pièce téléversée", "soumission")
    return toDossier(c.db, getDossierRow(c.db, r.numero))
  })
})

route("PATCH", "/dossiers/:numero/pieces", INSTRUCTION, (c) => {
  const { numero } = c.params
  const r = getDossierRow(c.db, numero)
  const nom = str(c.body.nom, "Pièce", 120)
  const statut = oneOf(c.body.statut, ["Validé", "En attente", "Refusé"] as const, "Statut")
  if (c.db.run("UPDATE pieces SET statut = ? WHERE dossier = ? AND nom = ?", statut, numero, nom).changes === 0) fail(404, "Pièce introuvable.")
  addEvent(c.db, numero, `Pièce « ${nom} » : ${statut}`, `Contrôle par ${c.user.prenom} ${c.user.nom}`, statut === "Validé" ? "validation" : "alerte")
  audit(c, "Pièce contrôlée", `${numero} — ${nom} : ${statut}`)
  if (statut === "Refusé")
    notifier(c.db, r.user_id, "piece", "Pièce justificative refusée", `Le document « ${nom} » de votre dossier ${numero} n'est pas recevable. Déposez-en une nouvelle version.`, "Statut dossier")
  return toDossier(c.db, getDossierRow(c.db, numero))
})

route("POST", "/dossiers/:numero/recours", ["ETUDIANT"], (c) => {
  const r = dossierAccessible(c, c.params.numero)
  if (r.statut !== "Refusé") fail(409, "Le recours n'est ouvert qu'aux dossiers refusés.")
  if (c.db.get("SELECT 1 FROM recours WHERE dossier = ?", r.numero)) fail(409, "Un recours a déjà été déposé pour ce dossier.")
  const motif = str(c.body.motif, "Motif du recours", 2000)
  if (motif.length < 30) fail(400, "Le recours doit être motivé (30 caractères minimum).")
  c.db.run("INSERT INTO recours (dossier, motif) VALUES (?, ?)", r.numero, motif)
  addEvent(c.db, r.numero, "Recours déposé", "En attente d'examen par la commission", "examen")
  audit(c, "Recours déposé", r.numero)
  return toDossier(c.db, getDossierRow(c.db, r.numero))
})

route("PATCH", "/dossiers/:numero/recours", [...INSTRUCTION, "COMMISSION"], (c) => {
  const { numero } = c.params
  const r = dossierAccessible(c, numero)
  const rec = c.db.get("SELECT * FROM recours WHERE dossier = ?", numero)
  if (!rec || rec.statut !== "Déposé") fail(409, "Aucun recours en attente pour ce dossier.")
  const statut = oneOf(c.body.statut, ["Accepté", "Rejeté"] as const, "Décision")
  const reponse = str(c.body.reponse, "Réponse motivée", 1000)
  c.db.tx(() => {
    c.db.run("UPDATE recours SET statut = ?, reponse = ? WHERE dossier = ?", statut, reponse, numero)
    if (statut === "Accepté") changerStatut(c.db, numero, "En examen", `Recours accepté : ${reponse}`)
    else {
      addEvent(c.db, numero, "Recours rejeté", reponse, "alerte")
      notifier(c.db, r.user_id, "statut", `Recours rejeté — dossier ${numero}`, reponse, "Statut dossier")
    }
    audit(c, `Recours ${statut.toLowerCase()}`, numero)
  })
  return toDossier(c.db, getDossierRow(c.db, numero))
})

// ── Cités et bâtiments (configuration réservée à l'administrateur) ──

const TYPES_CHAMBRE = ["Commune", "Individuelle"] as const

route("POST", "/batiments", ["ADMIN"], (c) => {
  const code = str(c.body.code, "Code du bâtiment", 2).toUpperCase()
  if (!/^[A-Z][A-Z0-9]?$/.test(code)) fail(400, "Le code du bâtiment est une lettre, éventuellement suivie d'un chiffre (A, B2…).")
  if (c.db.get("SELECT 1 FROM batiments WHERE code = ?", code)) fail(409, `Le Bâtiment ${code} existe déjà.`)
  const cite = str(c.body.cite, "Cité", 80)
  const type = oneOf(c.body.type, TYPES_CHAMBRE, "Type de chambres")
  const niveaux = int(c.body.niveaux, "Nombre de niveaux", 1, 9)
  const parNiveau = int(c.body.chambresParNiveau ?? 0, "Chambres par niveau", 0, 60)
  c.db.tx(() => {
    c.db.run("INSERT OR IGNORE INTO cites (nom) VALUES (?)", cite)
    c.db.run("INSERT INTO batiments (code, nom, cite, niveaux, type, concierge) VALUES (?, ?, ?, ?, ?, 'Poste vacant')", code, `Bâtiment ${code}`, cite, niveaux, type)
    for (let n = 1; n <= niveaux; n++)
      for (let i = 1; i <= parNiveau; i++)
        c.db.run(
          "INSERT INTO chambres (numero, batiment, bloc, capacite) VALUES (?, ?, ?, ?)",
          `${code}-${n}${String(i).padStart(2, "0")}`, code, `Niveau ${n}`, type === "Commune" ? 2 : 1,
        )
    audit(c, "Bâtiment créé", `Bâtiment ${code} — ${cite} — ${niveaux} niveaux, ${niveaux * parNiveau} chambres ${type.toLowerCase()}s`)
  })
})

route("PATCH", "/batiments/:code", ["ADMIN"], (c) => {
  const b = c.db.get("SELECT * FROM batiments WHERE code = ?", c.params.code)
  if (!b) fail(404, "Bâtiment introuvable.")
  const cite = c.body.cite !== undefined ? str(c.body.cite, "Cité", 80) : b.cite
  const type = c.body.type !== undefined ? oneOf(c.body.type, TYPES_CHAMBRE, "Type de chambres") : b.type
  c.db.tx(() => {
    if (type !== b.type) {
      if (type === "Individuelle") {
        const partagee = c.db.get<{ numero: string }>(
          `SELECT ch.numero FROM chambres ch JOIN dossiers d ON d.chambre = ch.numero
           WHERE ch.batiment = ? GROUP BY ch.numero HAVING COUNT(*) > 1 LIMIT 1`,
          b.code,
        )
        if (partagee) fail(409, `La chambre ${partagee.numero} héberge plusieurs occupants : relogez-les avant de passer le bâtiment en chambres individuelles.`)
      }
      // Le type de bâtiment détermine la capacité de toutes ses chambres.
      c.db.run("UPDATE chambres SET capacite = ? WHERE batiment = ?", type === "Commune" ? 2 : 1, b.code)
    }
    c.db.run("INSERT OR IGNORE INTO cites (nom) VALUES (?)", cite)
    c.db.run("UPDATE batiments SET cite = ?, type = ? WHERE code = ?", cite, type, b.code)
    audit(c, "Bâtiment modifié", `Bâtiment ${b.code} — ${cite} — chambres ${type.toLowerCase()}s${type !== b.type ? " (capacités synchronisées)" : ""}`)
  })
})

route("POST", "/cites", ["ADMIN"], (c) => {
  const nom = str(c.body.nom, "Nom de la cité", 80)
  if (c.db.get("SELECT 1 FROM cites WHERE nom = ? COLLATE NOCASE", nom)) fail(409, `La cité « ${nom} » existe déjà.`)
  c.db.run("INSERT INTO cites (nom) VALUES (?)", nom)
  audit(c, "Cité créée", nom)
})

route("DELETE", "/cites/:nom", ["ADMIN"], (c) => {
  const { nom } = c.params
  if (!c.db.get("SELECT 1 FROM cites WHERE nom = ?", nom)) fail(404, "Cité introuvable.")
  if (c.db.get("SELECT 1 FROM batiments WHERE cite = ?", nom)) fail(409, "Cette cité a encore des bâtiments : supprimez-les ou rattachez-les à une autre cité.")
  c.db.run("DELETE FROM cites WHERE nom = ?", nom)
  audit(c, "Cité supprimée", nom)
})

/** Renomme une cité : tous ses bâtiments et les demandes qui la visent suivent. */
route("PATCH", "/cites", ["ADMIN"], (c) => {
  const ancien = str(c.body.ancien, "Cité", 80)
  const nouveau = str(c.body.nouveau, "Nouveau nom", 80)
  if (!c.db.get("SELECT 1 FROM cites WHERE nom = ?", ancien)) fail(404, "Cité introuvable.")
  if (c.db.get("SELECT 1 FROM cites WHERE nom = ? COLLATE NOCASE AND nom <> ?", nouveau, ancien)) fail(409, `La cité « ${nouveau} » existe déjà.`)
  c.db.tx(() => {
    c.db.run("UPDATE cites SET nom = ? WHERE nom = ?", nouveau, ancien)
    // Toutes les tables qui référencent une cité par son nom suivent le renommage.
    for (const table of ["batiments", "dossiers", "activites", "associations", "infrastructures", "tickets", "maintenances"])
      c.db.run(`UPDATE ${table} SET cite = ? WHERE cite = ?`, nouveau, ancien)
    c.db.run("UPDATE commission_sessions SET titre = replace(titre, ?, ?)", ancien, nouveau)
    c.db.run("UPDATE dossier_events SET detail = replace(detail, ?, ?) WHERE detail LIKE ?", ancien, nouveau, `%${ancien}%`)
    audit(c, "Cité renommée", `${ancien} → ${nouveau}`)
  })
})

route("DELETE", "/batiments/:code", ["ADMIN"], (c) => {
  const { code } = c.params
  if (!c.db.get("SELECT 1 FROM batiments WHERE code = ?", code)) fail(404, "Bâtiment introuvable.")
  if (c.db.get("SELECT 1 FROM dossiers d JOIN chambres ch ON ch.numero = d.chambre WHERE ch.batiment = ?", code))
    fail(409, "Des résidents occupent ce bâtiment : relogez-les avant de le supprimer.")
  if (c.db.get("SELECT 1 FROM users WHERE role = 'CONCIERGE' AND batiment = ? AND actif = 1", code))
    fail(409, "Un concierge est affecté à ce bâtiment : réaffectez-le d'abord (Équipe & accès).")
  c.db.tx(() => {
    c.db.run("DELETE FROM chambres WHERE batiment = ?", code)
    c.db.run("UPDATE users SET batiment = NULL WHERE batiment = ?", code)
    c.db.run("DELETE FROM batiments WHERE code = ?", code)
    audit(c, "Bâtiment supprimé", `Bâtiment ${code}`)
  })
})

// ── Chambres ────────────────────────────────────────────────

route("GET", "/chambres", ACCES.chambres, (c) => {
  const batiment = perimetre(c)
  const batiments = listBatiments(c.db, batiment)
  const cites = batiment ? batiments.map((b) => b.cite) : c.db.all<{ nom: string }>("SELECT nom FROM cites ORDER BY nom").map((x) => x.nom)
  return { cites, batiments, chambres: listChambres(c.db, batiment) }
})

route("POST", "/chambres", INSTRUCTION, (c) => {
  const batiment = str(c.body.batiment, "Bâtiment", 2)
  if (!c.db.get("SELECT 1 FROM batiments WHERE code = ?", batiment)) fail(400, "Bâtiment inconnu.")
  const numero = str(c.body.numero, "Numéro", 10).toUpperCase()
  if (!new RegExp(`^${batiment}-\\d{3}$`).test(numero)) fail(400, `Le numéro doit être de la forme ${batiment}-123.`)
  if (c.db.get("SELECT 1 FROM chambres WHERE numero = ?", numero)) fail(409, `La chambre ${numero} existe déjà.`)
  c.db.run("INSERT INTO chambres (numero, batiment, bloc, capacite) VALUES (?, ?, ?, ?)", numero, batiment, str(c.body.bloc, "Niveau", 30), int(c.body.capacite, "Capacité", 1, 4))
  audit(c, "Chambre créée", numero)
})

route("PATCH", "/chambres/:numero", INSTRUCTION, (c) => {
  const { numero } = c.params
  const ch = c.db.get("SELECT * FROM chambres WHERE numero = ?", numero)
  if (!ch) fail(404, "Chambre introuvable.")
  const occupee = c.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM dossiers WHERE chambre = ?", numero)!.n
  if (c.body.capacite !== undefined) {
    const capacite = int(c.body.capacite, "Capacité", 1, 4)
    if (capacite < occupee) fail(409, `${occupee} occupant(s) : la capacité ne peut pas être inférieure.`)
    c.db.run("UPDATE chambres SET capacite = ? WHERE numero = ?", capacite, numero)
  }
  if (c.body.maintenance !== undefined) {
    if (c.body.maintenance && occupee > 0) fail(409, "Relogez d'abord les occupants avant de placer la chambre en maintenance.")
    c.db.run("UPDATE chambres SET maintenance = ? WHERE numero = ?", c.body.maintenance ? 1 : 0, numero)
  }
  audit(c, "Chambre modifiée", `${numero} — ${JSON.stringify(c.body)}`)
})

route("DELETE", "/chambres/:numero", INSTRUCTION, (c) => {
  const { numero } = c.params
  if (c.db.get("SELECT 1 FROM dossiers WHERE chambre = ?", numero)) fail(409, "Impossible de supprimer une chambre occupée.")
  if (c.db.run("DELETE FROM chambres WHERE numero = ?", numero).changes === 0) fail(404, "Chambre introuvable.")
  audit(c, "Chambre supprimée", numero)
})

// ── Paiements ───────────────────────────────────────────────

function confirmerPaiement(c: Ctx, p: Record<string, any>) {
  addEvent(c.db, p.dossier, "Paiement reçu", `${p.montant.toLocaleString("fr-FR")} FCFA — Réf. ${p.ref}`, "paiement")
  const d = getDossierRow(c.db, p.dossier)
  const reste = d.total - payeDe(c.db, p.dossier)
  notifier(
    c.db, d.user_id, "paiement", "Paiement confirmé",
    `Nous avons reçu ${p.montant.toLocaleString("fr-FR")} FCFA (reçu ${p.recu}). ${reste > 0 ? `Solde restant : ${reste.toLocaleString("fr-FR")} FCFA.` : "Votre loyer est soldé."}`,
    "Paiement",
  )
  const complet = c.db.get<RecuSignable>("SELECT p.*, d.nom, d.prenom, d.matricule, d.chambre FROM paiements p JOIN dossiers d ON d.numero = p.dossier WHERE p.ref = ?", p.ref)
  if (complet) signerRecu(c.db, complet)
}

route("GET", "/paiements", "auth", (c) => {
  const vide = { dossierNumero: null, montantTotal: 0, montantPaye: 0, soldeRestant: 0, echeance: "—", chambreNumero: "—", chambreCite: "—" }
  if (c.staff) exiger(c, COMPTA)
  if (c.staff)
    return { transactions: c.db.all(`${TXN_SELECT} ORDER BY p.created_at DESC, p.id DESC`).map(toTransaction), studentProfile: vide } satisfies PaymentStoreState

  const d = c.db.get("SELECT * FROM dossiers WHERE user_id = ? AND chambre IS NOT NULL ORDER BY created_at DESC LIMIT 1", c.user.id)
  const out: PaymentStoreState = {
    transactions: c.db.all(`${TXN_SELECT} WHERE d.user_id = ? ORDER BY p.created_at DESC, p.id DESC`, c.user.id).map(toTransaction),
    studentProfile: vide,
  }
  if (d) {
    const rec = toDossier(c.db, d)
    out.studentProfile = {
      dossierNumero: d.numero,
      montantTotal: d.total,
      montantPaye: rec.paiement!.paye,
      soldeRestant: Math.max(0, d.total - rec.paiement!.paye),
      echeance: rec.paiement!.echeance,
      chambreNumero: d.chambre,
      chambreCite: rec.chambre!.cite,
    }
  }
  return out
})

route("POST", "/paiements", ["ETUDIANT", ...COMPTA], async (c) => {
  const moyen = oneOf(c.body.moyenId, ["mtn", "orange", "banque"] as const, "Moyen de paiement")
  const montant = int(c.body.montant, "Montant", 1000, 1_000_000)
  const d = c.staff
    ? getDossierRow(c.db, str(c.body.dossierNumero, "Dossier"))
    : c.db.get("SELECT * FROM dossiers WHERE user_id = ? AND chambre IS NOT NULL ORDER BY created_at DESC LIMIT 1", c.user.id)
  if (!d?.chambre) fail(409, "Le paiement n'est possible qu'après l'attribution d'une chambre.")

  const params = getParametres(c.db)
  let telephone: string | null = null
  if (moyen !== "banque") {
    if (!simulationPaiementAutorisee() || !params.options.paiementMomo) fail(409, "Le paiement Mobile Money est momentanément désactivé.")
    telephone = str(c.body.telephone, "Téléphone", 30).replace(/\D/g, "").replace(/^237/, "")
    const op = operateur(telephone)
    if (!op) fail(400, "Numéro de téléphone invalide (9 chiffres commençant par 6).")
    if (op !== moyen) fail(400, `Ce numéro n'est pas un numéro ${moyen === "mtn" ? "MTN" : "Orange"}.`)
  }

  const n = crypto.randomInt(100000, 999999)
  const ref = `TXN-${n}`
  const annee = params.campagne.annee.match(/\d{4}/)?.[0] ?? anneeCampagne()
  const recu = `REC-${annee}-${n}`
  const code = `UY1-DCOU-${crypto.randomBytes(16).toString("hex").toUpperCase()}`

  // Réservation atomique : la ligne « En cours » est créée avant l'appel à l'opérateur.
  // Deux requêtes concurrentes ne peuvent donc pas engager plus que le solde restant.
  c.db.tx(() => {
    const courant = getDossierRow(c.db, d.numero)
    if (!courant.chambre) fail(409, "Le paiement n'est possible qu'après l'attribution d'une chambre.")
    // Les versements déclarés mais non encore validés comptent dans le plafond.
    const engage = c.db.get<{ s: number }>("SELECT COALESCE(SUM(montant), 0) AS s FROM paiements WHERE dossier = ? AND statut IN ('Confirmé', 'En cours')", d.numero)!.s
    if (montant > courant.total - engage) fail(409, `Le montant dépasse le solde restant (${Math.max(0, courant.total - engage).toLocaleString("fr-FR")} FCFA).`)
    // Double clic ou renvoi du formulaire. Une tentative échouée peut, elle, être relancée aussitôt.
    if (c.db.get("SELECT 1 FROM paiements WHERE dossier = ? AND montant = ? AND moyen = ? AND statut <> 'Échoué' AND created_at > datetime('now', '-30 seconds')", d.numero, montant, moyen))
      fail(409, "Un paiement identique vient d'être enregistré. Patientez avant de réessayer.")
    c.db.run(
      "INSERT INTO paiements (ref, dossier, moyen, telephone, montant, statut, motif, recu, code, provider_ref, cree_par) VALUES (?, ?, ?, ?, ?, 'En cours', ?, ?, ?, NULL, ?)",
      ref, d.numero, moyen, telephone ? `+237 ${telephone}` : null, montant, `Loyer chambre ${courant.chambre}`, recu, code, c.user.id,
    )
  })

  let res: Awaited<ReturnType<typeof paymentProvider.requestToPay>>
  try {
    res = await paymentProvider.requestToPay({ ref, moyen, telephone: telephone ?? "", montant })
  } catch (e) {
    c.db.run("UPDATE paiements SET statut = 'Échoué', motif = 'Erreur de communication avec l''opérateur' WHERE ref = ? AND statut = 'En cours'", ref)
    throw e
  }

  c.db.tx(() => {
    const p = c.db.get("SELECT * FROM paiements WHERE ref = ?", ref)!
    if (p.statut !== "En cours") {
      // Réglé entre-temps (webhook) : on n'écrase pas la décision déjà enregistrée.
      if (res.providerRef) c.db.run("UPDATE paiements SET provider_ref = COALESCE(provider_ref, ?) WHERE ref = ?", res.providerRef, ref)
      return
    }
    c.db.run(
      "UPDATE paiements SET statut = ?, motif = COALESCE(?, motif), provider_ref = ? WHERE ref = ?",
      res.statut, res.motif ?? null, res.providerRef, ref,
    )
    const maj = c.db.get("SELECT * FROM paiements WHERE ref = ?", ref)!
    if (res.statut === "Confirmé") confirmerPaiement(c, maj)
    audit(c, `Paiement ${res.statut.toLowerCase()}`, `${ref} — ${montant.toLocaleString("fr-FR")} FCFA — dossier ${d.numero}`)
  })
  if (res.statut === "Échoué") fail(402, `Paiement refusé par l'opérateur : ${res.motif ?? "motif inconnu"}.`)
  return toTransaction(c.db.get(`${TXN_SELECT} WHERE p.ref = ?`, ref)!)
})

/** Règle un paiement « En cours ». À appeler dans une transaction : l'état est relu sous verrou. */
function reglerEnCours(c: Ctx, ref: string, statut: "Confirmé" | "Échoué") {
  const p = c.db.get("SELECT * FROM paiements WHERE ref = ?", ref)
  if (!p) fail(404, "Transaction introuvable.")
  if (p.statut !== "En cours") fail(409, "Seul un paiement en cours peut être validé ou rejeté.")
  if (c.user && p.cree_par === c.user.id) fail(403, "Un agent ne peut pas valider son propre versement.")
  if (statut === "Confirmé") {
    const d = getDossierRow(c.db, p.dossier)
    if (p.montant > d.total - payeDe(c.db, p.dossier)) fail(409, "Ce versement dépasse le solde restant du dossier.")
  }
  c.db.run("UPDATE paiements SET statut = ? WHERE ref = ?", statut, p.ref)
  if (statut === "Confirmé") confirmerPaiement(c, p)
}

route("PATCH", "/paiements/:ref", COMPTA, (c) => {
  const statut = oneOf(c.body.statut, ["Confirmé", "Échoué"] as const, "Statut")
  c.db.tx(() => {
    const p = c.db.get("SELECT * FROM paiements WHERE ref = ?", c.params.ref)
    if (!p) fail(404, "Transaction introuvable.")
    reglerEnCours(c, p.ref, statut)
    audit(c, statut === "Confirmé" ? "Versement validé" : "Versement rejeté", `${p.ref} — ${p.montant.toLocaleString("fr-FR")} FCFA`)
  })
  return toTransaction(c.db.get(`${TXN_SELECT} WHERE p.ref = ?`, c.params.ref)!)
})

// Notification asynchrone de l'opérateur. Corps : { "providerRef": "...", "status": "SUCCESSFUL" | "FAILED" }
route("POST", "/paiements/webhook", "public", (c) => {
  if (!simulationPaiementAutorisee()) fail(404, "Connecteur de paiement non configuré.")
  if (!verifyWebhookSignature(c.raw, c.req.headers.get("x-signature"), c.req.headers.get("x-timestamp")))
    fail(401, "Signature ou horodatage invalide.")
  const providerRef = str(c.body.providerRef, "providerRef", 120)
  const statut = oneOf(c.body.status, ["SUCCESSFUL", "FAILED"] as const, "Statut")
  c.db.tx(() => {
    const p = c.db.get("SELECT * FROM paiements WHERE provider_ref = ?", providerRef)
    if (!p) fail(404, "Transaction inconnue.")
    // Idempotent : un webhook rejoué sur une transaction déjà réglée est simplement acquitté.
    if (p.statut === "En cours") {
      reglerEnCours(c, p.ref, statut === "SUCCESSFUL" ? "Confirmé" : "Échoué")
      audit(c, "Webhook paiement", `${p.ref} — ${p.montant.toLocaleString("fr-FR")} FCFA — ${statut}`)
    }
  })
  return { ok: true }
})

route("GET", "/verification/:code", "public", (c) => {
  limiter(c.db, `verification:${cleReseau(c.req)}`, 120, 60_000)
  const code = c.params.code.trim().toUpperCase()
  const reponse = (data: object) => json(data, { headers: NO_STORE })
  if (!/^[A-Z0-9-]{1,100}$/.test(code)) return reponse({ valide: false })
  const recu = (code.startsWith("REC-") || code.startsWith("UY1-DCOU-"))
    ? c.db.get<RecuSignable & Record<string, any>>(`${TXN_SELECT} WHERE (upper(p.code) = ? OR upper(p.recu) = ?) AND p.statut = 'Confirmé'`, code, code)
    : undefined
  const signe = documentParCode(c.db, recu?.code ?? code)
  if (!signe || !signatureValide(c.db, signe.payload, signe.signature)) return reponse({ valide: false })
  const verificationUrl = `${c.url.origin}/verification?code=${encodeURIComponent(signe.code)}`
  const preuve = { valide: true, type: signe.type, code: signe.code, verificationUrl, signeLe: signe.created_at }
  if (signe.type === "RECU") {
    if (!recu || recuPayload(recu) !== signe.payload) return reponse({ valide: false })
    const t = toTransaction(recu)
    return reponse({ ...preuve, signature: signe.signature, recuNumero: t.recuNumero, montant: t.montant, date: t.date })
  }
  return reponse(preuve)
})
