// Vie de la cité : délégations étudiantes, planning de nettoyage des week-ends et annonces.

import { audit, exiger, fail, int, oneOf, optStr, perimetre, route, str, type Ctx } from "../http"
import { mandatLabels, type AnnonceCiteItem, type MandatItem, type MandatRole, type NettoyageParticipant, type NettoyagePlanningItem, type VieCiteData, type VieCiteResident } from "../../types"

const GESTION_BATIMENT = ["ADMIN", "GESTIONNAIRE", "CONCIERGE"] as const

function mandatsActifs(c: Ctx, userId: number): MandatItem[] {
  return c.db
    .all(
      `SELECT m.*, u.nom, u.prenom, u.matricule, n.prenom AS nomme_prenom, n.nom AS nomme_nom
       FROM mandats m JOIN users u ON u.id = m.user_id LEFT JOIN users n ON n.id = m.nomme_par
       WHERE m.user_id = ? AND m.actif = 1 ORDER BY m.created_at`,
      userId,
    )
    .map(toMandat)
}

function toMandat(r: Record<string, any>): MandatItem {
  return {
    id: String(r.id), userId: r.user_id, etudiant: `${r.prenom} ${r.nom}`.trim(), matricule: r.matricule,
    role: r.role, batiment: r.batiment, niveau: r.niveau,
    nommePar: [r.nomme_prenom, r.nomme_nom].filter(Boolean).join(" ") || undefined,
    createdAt: r.created_at,
  }
}

/** Bâtiment du logement de l'étudiant, avec son niveau de chambre. */
function logementEtudiant(c: Ctx, userId: number) {
  return c.db.get<{ batiment: string; chambre: string; niveau: number }>(
    `SELECT ch.batiment, d.chambre, CAST(replace(ch.bloc, 'Niveau ', '') AS INTEGER) AS niveau
     FROM dossiers d JOIN chambres ch ON ch.numero = d.chambre
     WHERE d.user_id = ? AND d.chambre IS NOT NULL ORDER BY d.created_at DESC LIMIT 1`,
    userId,
  )
}

function residentsBatiment(c: Ctx, batiment: string | null, niveau = 0): VieCiteResident[] {
  return c.db
    .all(
      `SELECT u.id AS user_id, u.nom, u.prenom, u.matricule, d.chambre, ch.batiment,
         CAST(replace(ch.bloc, 'Niveau ', '') AS INTEGER) AS niveau,
         (SELECT m.role FROM mandats m WHERE m.user_id = u.id AND m.actif = 1 AND m.batiment = ch.batiment LIMIT 1) AS mandat
       FROM dossiers d JOIN users u ON u.id = d.user_id JOIN chambres ch ON ch.numero = d.chambre
       WHERE d.chambre IS NOT NULL ${batiment ? "AND ch.batiment = ?" : ""}
         ${niveau ? "AND ch.bloc = ?" : ""}
       GROUP BY u.id ORDER BY ch.batiment, ch.bloc, d.chambre, u.nom`,
      ...(batiment ? [batiment] : []),
      ...(niveau ? [`Niveau ${niveau}`] : []),
    )
    .map((r) => ({
      userId: r.user_id, etudiant: `${r.prenom} ${r.nom}`.trim(), matricule: r.matricule,
      chambre: r.chambre, batiment: r.batiment, niveau: r.niveau, mandat: r.mandat ?? undefined,
    }))
}

function participants(c: Ctx, planningId: number): NettoyageParticipant[] {
  return c.db
    .all(
      `SELECT np.*, u.nom, u.prenom, u.matricule, d.chambre
       FROM nettoyage_participants np JOIN users u ON u.id = np.user_id
       LEFT JOIN dossiers d ON d.user_id = np.user_id AND d.chambre IS NOT NULL
       WHERE np.planning_id = ? ORDER BY d.chambre, u.nom`,
      planningId,
    )
    .map((r) => ({
      id: String(r.id), userId: r.user_id, etudiant: `${r.prenom} ${r.nom}`.trim(), matricule: r.matricule,
      chambre: r.chambre ?? "—", statut: r.statut, justification: r.justification ?? undefined,
      signeLe: r.signe_le ?? undefined,
    }))
}

function toPlanning(c: Ctx, r: Record<string, any>): NettoyagePlanningItem {
  return {
    id: String(r.id), batiment: r.batiment, date: r.date, jour: r.jour, zone: r.zone, statut: r.statut,
    notes: r.notes, organisateur: [r.org_prenom, r.org_nom].filter(Boolean).join(" ") || undefined,
    participants: participants(c, r.id), createdAt: r.created_at,
  }
}

const PLANNING_SELECT = `SELECT p.*, u.prenom AS org_prenom, u.nom AS org_nom
  FROM nettoyage_plannings p LEFT JOIN users u ON u.id = p.organisateur_id`

function peutGerer(c: Ctx, batiment: string): boolean {
  if ((GESTION_BATIMENT as readonly string[]).includes(c.user.role)) {
    if (c.user.role !== "CONCIERGE") return true
    return perimetre(c) === batiment
  }
  return !!c.db.get("SELECT 1 FROM mandats WHERE user_id = ? AND batiment = ? AND actif = 1", c.user.id, batiment)
}

function niveauMandat(c: Ctx, batiment: string): number {
  const m = c.db.get<{ role: MandatRole; niveau: number }>(
    "SELECT role, niveau FROM mandats WHERE user_id = ? AND batiment = ? AND actif = 1 LIMIT 1",
    c.user.id, batiment,
  )
  return m?.role === "CHEF_PALIER" ? m.niveau : 0
}

function batimentsVisibles(c: Ctx): { code: string; nom: string; niveaux: number }[] {
  const code = c.user.role === "CONCIERGE" ? perimetre(c) : null
  return c.db.all(`SELECT code, nom, niveaux FROM batiments ${code ? "WHERE code = ?" : ""} ORDER BY code`, ...(code ? [code] : []))
}

function vieCite(c: Ctx): VieCiteData {
  const mesMandats = mandatsActifs(c, c.user.id)
  const logement = c.user.role === "ETUDIANT" ? logementEtudiant(c, c.user.id) : null
  const batiment =
    c.user.role === "CONCIERGE" ? perimetre(c) : mesMandats[0]?.batiment ?? logement?.batiment ?? undefined
  const batiments = batimentsVisibles(c)
  const peutNommer = (GESTION_BATIMENT as readonly string[]).includes(c.user.role)
  const peutGerer = peutNommer || mesMandats.length > 0
  const niveau = mesMandats[0]?.role === "CHEF_PALIER" ? mesMandats[0].niveau : logement?.niveau ?? 0

  const mandats = c.db
    .all(
      `SELECT m.*, u.nom, u.prenom, u.matricule, n.prenom AS nomme_prenom, n.nom AS nomme_nom
       FROM mandats m JOIN users u ON u.id = m.user_id LEFT JOIN users n ON n.id = m.nomme_par
       WHERE m.actif = 1 ${batiment ? "AND m.batiment = ?" : ""} ORDER BY m.batiment, m.role, m.niveau`,
      ...(batiment ? [batiment] : []),
    )
    .map(toMandat)

  const plannings = c.db
    .all(`${PLANNING_SELECT} ${batiment ? "WHERE p.batiment = ?" : ""} ORDER BY p.date DESC LIMIT 40`, ...(batiment ? [batiment] : []))
    .map((r) => toPlanning(c, r))

  const annonces = c.db
    .all(
      `SELECT a.*, u.prenom AS auteur_prenom, u.nom AS auteur_nom FROM annonces_cite a LEFT JOIN users u ON u.id = a.auteur_id
       ${batiment ? "WHERE a.batiment = ?" : ""} ORDER BY a.created_at DESC LIMIT 30`,
      ...(batiment ? [batiment] : []),
    )
    .map((a): AnnonceCiteItem => ({
      id: String(a.id), batiment: a.batiment, niveau: a.niveau, titre: a.titre, message: a.message,
      auteur: [a.auteur_prenom, a.auteur_nom].filter(Boolean).join(" ") || "DCOU", createdAt: a.created_at,
    }))

  return {
    mesMandats, mandats, plannings, annonces,
    residents: peutGerer ? residentsBatiment(c, batiment ?? null) : [],
    batiments, peutNommer, peutGerer, batiment: batiment ?? undefined, niveaux: batiments.find((b) => b.code === batiment)?.niveaux ?? 0,
  }
}

route("GET", "/vie-cite", "auth", vieCite)

route("POST", "/vie-cite/mandats", "auth", (c) => {
  exiger(c, [...GESTION_BATIMENT])
  const userId = int(c.body.userId, "Résident", 1, Number.MAX_SAFE_INTEGER)
  const role = oneOf(c.body.role, ["DELEGUE_BATIMENT", "CHEF_PALIER"] as const, "Mandat")
  const batiment =
    c.user.role === "CONCIERGE" ? perimetre(c) : str(c.body.batiment, "Bâtiment", 2).toUpperCase()
  const b = c.db.get("SELECT * FROM batiments WHERE code = ?", batiment)
  if (!b) fail(404, "Bâtiment introuvable.")
  if (!c.db.get("SELECT 1 FROM dossiers d JOIN chambres ch ON ch.numero = d.chambre WHERE d.user_id = ? AND ch.batiment = ?", userId, batiment))
    fail(400, "Cet étudiant ne réside pas dans ce bâtiment.")
  const niveau = role === "CHEF_PALIER" ? int(c.body.niveau, "Niveau", 1, b.niveaux) : 0
  if (c.db.get("SELECT 1 FROM mandats WHERE user_id = ? AND actif = 1", userId))
    fail(409, "Cet étudiant a déjà un mandat actif.")
  if (c.db.get("SELECT 1 FROM mandats WHERE role = ? AND batiment = ? AND niveau = ? AND actif = 1", role, batiment, niveau))
    fail(409, "Ce poste est déjà pourvu.")
  const id = Number(
    c.db.run("INSERT INTO mandats (user_id, role, batiment, niveau, nomme_par) VALUES (?, ?, ?, ?, ?)", userId, role, batiment, niveau, c.user.id).lastInsertRowid,
  )
  audit(c, "Mandat étudiant attribué", `${mandatLabels[role]} · Bâtiment ${batiment}${niveau ? ` · niveau ${niveau}` : ""}`)
  return toMandat(c.db.get(
    `SELECT m.*, u.nom, u.prenom, u.matricule, n.prenom AS nomme_prenom, n.nom AS nomme_nom
     FROM mandats m JOIN users u ON u.id = m.user_id LEFT JOIN users n ON n.id = m.nomme_par WHERE m.id = ?`, id,
  )!)
})

route("PATCH", "/vie-cite/mandats/:id", "auth", (c) => {
  exiger(c, [...GESTION_BATIMENT])
  const m = c.db.get("SELECT * FROM mandats WHERE id = ?", int(c.params.id, "Mandat", 1, Number.MAX_SAFE_INTEGER))
  if (!m) fail(404, "Mandat introuvable.")
  if (c.user.role === "CONCIERGE" && m.batiment !== perimetre(c)) fail(403, "Ce mandat n'est pas dans votre bâtiment.")
  if (c.body.actif !== false) fail(400, "Seule la révocation est prise en charge.")
  c.db.run("UPDATE mandats SET actif = 0 WHERE id = ?", m.id)
  audit(c, "Mandat étudiant révoqué", `${mandatLabels[m.role as MandatRole]} · Bâtiment ${m.batiment}`)
  return { ok: true }
})

route("POST", "/vie-cite/plannings", "auth", (c) => {
  const batiment = c.user.role === "CONCIERGE"
    ? perimetre(c) ?? fail(403, "Aucun bâtiment ne vous est affecté.")
    : c.user.role === "ETUDIANT"
      ? c.db.get<{ batiment: string }>("SELECT m.batiment FROM mandats m WHERE m.user_id = ? AND m.actif = 1 LIMIT 1", c.user.id)?.batiment ?? fail(403, "Aucun mandat actif.")
      : str(c.body.batiment, "Bâtiment", 2).toUpperCase()
  if (!peutGerer(c, batiment)) fail(403, "Vous ne pouvez pas organiser ce bâtiment.")
  const date = str(c.body.date, "Date", 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(400, "Date invalide (AAAA-MM-JJ).")
  const dt = new Date(`${date}T12:00:00Z`)
  if (Number.isNaN(dt.getTime())) fail(400, "Date invalide.")
  if ([0, 6].includes(dt.getUTCDay()) === false) fail(400, "Le nettoyage a lieu le samedi ou le dimanche.")
  if (date < new Date().toISOString().slice(0, 10)) fail(400, "La date est déjà passée.")
  if (c.db.get("SELECT 1 FROM nettoyage_plannings WHERE batiment = ? AND date = ?", batiment, date))
    fail(409, "Un planning existe déjà pour ce bâtiment à cette date.")
  const jour = dt.getUTCDay() === 6 ? "Samedi" : "Dimanche"
  const zone = optStr(c.body.zone, 80) ?? "Parties communes"

  let ids: number[]
  if (Array.isArray(c.body.participants) && c.body.participants.length) {
    ids = [...new Set(c.body.participants.map((x: unknown) => int(x, "Participant", 1, Number.MAX_SAFE_INTEGER)))]
    const residents = new Set(residentsBatiment(c, batiment).map((r) => r.userId))
    if (ids.some((id) => !residents.has(id))) fail(400, "Un participant ne réside pas dans ce bâtiment.")
  } else {
    const residents = c.db.all<{ id: number; n: number }>(
      `SELECT u.id, COUNT(np.id) AS n FROM dossiers d JOIN users u ON u.id = d.user_id
       JOIN chambres ch ON ch.numero = d.chambre LEFT JOIN nettoyage_participants np ON np.user_id = u.id
       WHERE ch.batiment = ? GROUP BY u.id ORDER BY n, ch.bloc, d.chambre`,
      batiment,
    )
    const taille = Math.min(residents.length, Math.max(4, Math.ceil(residents.length / 6)))
    ids = residents.slice(0, taille).map((r) => r.id)
  }
  if (!ids.length) fail(409, "Aucun résident à affecter dans ce bâtiment.")

  let id = 0
  c.db.tx(() => {
    id = Number(c.db.run(
      "INSERT INTO nettoyage_plannings (batiment, date, jour, zone, organisateur_id) VALUES (?, ?, ?, ?, ?)",
      batiment, date, jour, zone, c.user.id,
    ).lastInsertRowid)
    for (const userId of ids) c.db.run("INSERT INTO nettoyage_participants (planning_id, user_id) VALUES (?, ?)", id, userId)
  })
  audit(c, "Planning de nettoyage créé", `Bâtiment ${batiment} · ${jour} ${date} · ${ids.length} résident(s)`)
  return toPlanning(c, c.db.get(`${PLANNING_SELECT} WHERE p.id = ?`, id)!)
})

route("PATCH", "/vie-cite/plannings/:id", "auth", (c) => {
  const p = c.db.get("SELECT * FROM nettoyage_plannings WHERE id = ?", int(c.params.id, "Planning", 1, Number.MAX_SAFE_INTEGER))
  if (!p) fail(404, "Planning introuvable.")
  if (!peutGerer(c, p.batiment)) fail(403, "Vous ne pouvez pas modifier ce planning.")
  const statut = oneOf(c.body.statut, ["Planifié", "Terminé", "Annulé"] as const, "Statut")
  const notes = optStr(c.body.notes, 1000) ?? p.notes
  c.db.run("UPDATE nettoyage_plannings SET statut = ?, notes = ? WHERE id = ?", statut, notes, p.id)
  audit(c, "Planning de nettoyage mis à jour", `Bâtiment ${p.batiment} · ${p.date} · ${statut}`)
  return toPlanning(c, c.db.get(`${PLANNING_SELECT} WHERE p.id = ?`, p.id)!)
})

route("PATCH", "/vie-cite/participants/:id", "auth", (c) => {
  const np = c.db.get(
    "SELECT np.*, p.batiment FROM nettoyage_participants np JOIN nettoyage_plannings p ON p.id = np.planning_id WHERE np.id = ?",
    int(c.params.id, "Participation", 1, Number.MAX_SAFE_INTEGER),
  )
  if (!np) fail(404, "Participation introuvable.")
  const etudiant = c.user.role === "ETUDIANT"
  if (etudiant && np.user_id !== c.user.id) fail(403, "Cette affectation ne vous appartient pas.")
  if (!etudiant && !peutGerer(c, np.batiment)) fail(403, "Vous ne pouvez pas modifier ce bâtiment.")
  const statut = oneOf(c.body.statut, etudiant ? (["Présent", "Excusé"] as const) : (["À faire", "Présent", "Absent", "Excusé"] as const), "Statut")
  const justification = optStr(c.body.justification, 500)
  if (statut === "Excusé" && !justification) fail(400, "Une excuse doit être justifiée.")
  c.db.run("UPDATE nettoyage_participants SET statut = ?, justification = ?, signe_le = datetime('now') WHERE id = ?", statut, justification, np.id)
  return { ok: true }
})

route("POST", "/vie-cite/annonces", "auth", (c) => {
  const mesMandats = mandatsActifs(c, c.user.id)
  const batiment = c.user.role === "CONCIERGE"
    ? perimetre(c) ?? fail(403, "Aucun bâtiment ne vous est affecté.")
    : mesMandats[0]?.batiment ?? str(c.body.batiment, "Bâtiment", 2).toUpperCase()
  if (!peutGerer(c, batiment)) fail(403, "Vous ne pouvez pas publier dans ce bâtiment.")
  const titre = str(c.body.titre, "Titre", 120)
  const message = str(c.body.message, "Message", 2000)
  const niveau = mesMandats[0]?.role === "CHEF_PALIER" ? mesMandats[0].niveau : int(c.body.niveau ?? 0, "Niveau", 0, 9)
  const id = Number(
    c.db.run("INSERT INTO annonces_cite (batiment, niveau, titre, message, auteur_id) VALUES (?, ?, ?, ?, ?)", batiment, niveau, titre, message, c.user.id).lastInsertRowid,
  )
  const destinataires = residentsBatiment(c, batiment, niveau)
  c.db.tx(() => {
    for (const r of destinataires)
      c.db.run("INSERT INTO inbox (user_id, titre, message, type) VALUES (?, ?, ?, 'Vie de la cité')", r.userId, titre, message)
  })
  audit(c, "Annonce de cité publiée", `Bâtiment ${batiment}${niveau ? ` · niveau ${niveau}` : ""} · ${titre}`)
  return c.db.get("SELECT * FROM annonces_cite WHERE id = ?", id)
})
