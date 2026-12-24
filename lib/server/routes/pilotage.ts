// Pilotage administratif P1 : décisionnel, rapports, grand livre, clés, maintenance SLA,
// modèles de communication, sécurité/conservation et audit filtrable.

import { audit, exiger, fail, fmtDate, fmtHeure, int, oneOf, optStr, perimetre, route, str, type Ctx } from "../http"
import { getParametres } from "../domain"
import { journaliserAcces } from "../acces"
import {
  ACCES, type AuditDonnees, type ChargeItem, type CleItem, type GrandLivreData, type MaintenanceSlaItem,
  type ModeleMessageItem, type PilotageDecisionnel, type RapportData, type Role, type SecuriteData,
} from "../../types"

const GESTION: Role[] = ["ADMIN", "GESTIONNAIRE"]
const COMPTA: Role[] = ["ADMIN", "GESTIONNAIRE", "COMPTABLE"]
const TERRAIN: Role[] = ["ADMIN", "GESTIONNAIRE", "CONCIERGE"]
const ADMIN: Role[] = ["ADMIN"]

const anneeDemandee = (c: Ctx) => optStr(c.url.searchParams.get("annee"), 20) ?? getParametres(c.db).campagne.annee
function batimentDemande(c: Ctx): string {
  if (c.user.role === "CONCIERGE") return perimetre(c) || fail(403, "Aucun bâtiment ne vous est affecté.")
  return optStr(c.url.searchParams.get("batiment"), 2)?.toUpperCase() ?? ""
}

// ── Tableau de bord décisionnel ────────────────────────────

route("GET", "/pilotage/decisionnel", ["ADMIN", "GESTIONNAIRE", "COMPTABLE", "COMMISSION"], (c): PilotageDecisionnel => {
  const annee = anneeDemandee(c)
  const batiment = batimentDemande(c)
  const annees = [...new Set([
    getParametres(c.db).campagne.annee,
    ...c.db.all<{ annee: string }>(
      `SELECT DISTINCT annee FROM dossiers WHERE annee IS NOT NULL AND annee <> ''${c.user.role === "COMMISSION" ? " AND commission_statut IS NOT NULL" : ""}`,
    ).map((r) => r.annee),
  ])].sort((a, b) => b.localeCompare(a, "fr"))
  if (c.user.role === "COMMISSION") {
    const compte = c.db.all<{ label: string; valeur: number }>(
      "SELECT commission_statut AS label, COUNT(*) AS valeur FROM dossiers WHERE annee = ? AND commission_statut IS NOT NULL GROUP BY commission_statut",
      annee,
    )
    return {
      annees, annee, batiment: "", batiments: [],
      kpis: ["À examiner", "En délibération", "Retenu", "Refusé"].map((label) => ({
        label, valeur: String(compte.find((x) => x.label === label)?.valeur ?? 0), detail: "dossiers transmis",
      })),
      repartition: compte, recettesMensuelles: [], occupationBatiments: [],
    }
  }
  const batiments = c.db.all<{ code: string; nom: string }>("SELECT code, nom FROM batiments ORDER BY code")
  const filtreBat = batiment ? " AND ch.batiment = ?" : ""
  const paramsBat = batiment ? [batiment] : []

  const dossiers = c.db.all(
    `SELECT d.*, ch.batiment FROM dossiers d LEFT JOIN chambres ch ON ch.numero = d.chambre
     WHERE d.annee = ?${filtreBat} ORDER BY d.numero`,
    annee, ...paramsBat,
  )
  const lits = c.db.get<{ n: number }>(
    `SELECT COALESCE(SUM(c.capacite), 0) AS n FROM chambres c ${batiment ? "WHERE c.batiment = ?" : ""}`,
    ...paramsBat,
  )!.n
  const occupes = dossiers.filter((d) => d.chambre).length
  const recettes = c.db.get<{ n: number }>(
    `SELECT COALESCE(SUM(p.montant), 0) AS n FROM paiements p JOIN dossiers d ON d.numero = p.dossier
     LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE d.annee = ? AND p.statut = 'Confirmé'${filtreBat}`,
    annee, ...paramsBat,
  )!.n
  const totalDu = dossiers.reduce((s, d) => s + d.total, 0)
  const liberes = c.db.get<{ n: number }>(
    `SELECT COUNT(*) AS n FROM renouvellements r JOIN dossiers d ON d.numero = r.dossier
     LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE d.annee = ? AND r.statut = 'Libéré'${filtreBat}`,
    annee, ...paramsBat,
  )!.n
  const delai = c.db.get<{ n: number | null }>(
    `SELECT AVG(julianday(COALESCE(
       (SELECT MIN(ev.created_at) FROM dossier_events ev WHERE ev.dossier = d.numero AND ev.type IN ('decision', 'attribution')),
       d.created_at)) - julianday(d.created_at)) AS n
     FROM dossiers d LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE d.annee = ?${filtreBat}`,
    annee, ...paramsBat,
  )!.n ?? 0
  const repartition = Object.entries(
    dossiers.reduce((acc: Record<string, number>, d) => { acc[d.statut] = (acc[d.statut] ?? 0) + 1; return acc }, {}),
  ).map(([label, valeur]) => ({ label, valeur }))
  const recettesMensuelles = c.db.all<{ mois: string; montant: number }>(
    `SELECT substr(p.created_at, 1, 7) AS mois, SUM(p.montant) AS montant
     FROM paiements p JOIN dossiers d ON d.numero = p.dossier LEFT JOIN chambres ch ON ch.numero = d.chambre
     WHERE d.annee = ? AND p.statut = 'Confirmé'${filtreBat} GROUP BY mois ORDER BY mois`,
    annee, ...paramsBat,
  )
  const occupationBatiments = batiments.map((b) => {
    const total = c.db.get<{ n: number }>("SELECT COALESCE(SUM(capacite), 0) AS n FROM chambres WHERE batiment = ?", b.code)!.n
    const occupe = c.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM dossiers d JOIN chambres ch ON ch.numero = d.chambre WHERE ch.batiment = ? AND d.annee = ? AND d.chambre IS NOT NULL",
      b.code, annee,
    )!.n
    return { code: b.code, occupe, total }
  })

  return {
    annees, annee, batiment, batiments,
    kpis: [
      { label: "Taux d'occupation", valeur: `${lits ? Math.round((occupes / lits) * 100) : 0}%`, detail: `${occupes}/${lits} lits` },
      { label: "Recettes encaissées", valeur: `${recettes.toLocaleString("fr-FR")} FCFA`, detail: "paiements confirmés" },
      { label: "Créances", valeur: `${Math.max(0, totalDu - recettes).toLocaleString("fr-FR")} FCFA`, detail: "reste à recouvrer" },
      { label: "Taux de rotation", valeur: `${occupes ? Math.round((liberes / occupes) * 100) : 0}%`, detail: `${liberes} libération(s)` },
      { label: "Délai moyen", valeur: `${Math.max(0, Math.round(delai))} j`, detail: "dépôt → décision/attribution" },
    ],
    repartition,
    recettesMensuelles,
    occupationBatiments,
  }
})

// ── Rapports exportables ───────────────────────────────────

route("GET", "/pilotage/rapports/:type", ["ADMIN", "GESTIONNAIRE", "COMPTABLE", "COMMISSION"], (c): RapportData => {
  const type = oneOf(c.params.type, ["occupation", "recettes", "creances", "nominatif", "pv"] as const, "Rapport")
  exiger(c, type === "pv" ? [...GESTION, "COMMISSION"] : type === "nominatif" ? GESTION : COMPTA)
  const genereLe = new Date().toISOString()
  if (type === "pv") {
    // Les sessions historiques ne sont rattachées ni à une campagne ni à un bâtiment.
    const lignes = c.db.all("SELECT * FROM commission_sessions WHERE statut = 'Clôturée' ORDER BY date DESC, id")
    journaliserAcces(c, "lecture/export", "rapport de commission", `pv · ${lignes.length} session(s)`)
    return { titre: "Registre des procès-verbaux", entetes: ["Session", "Titre", "Date", "Statut", "Prévus", "Traités", "Retenus", "Refusés", "Présents"], lignes: lignes.map((x) => [x.id, x.titre, x.date, x.statut, String(x.dossiers_prevus), String(x.dossiers_traites), String(x.retenus), String(x.refuses), String(x.presents)]), genereLe }
  }
  const annee = anneeDemandee(c)
  const batiment = batimentDemande(c)
  const filtreBat = batiment ? " AND ch.batiment = ?" : ""
  const paramsBat = batiment ? [batiment] : []
  const tracer = (n: number) => journaliserAcces(c, "lecture/export", "rapport de pilotage", `${type} · ${annee} · ${batiment || "tous bâtiments"} · ${n} ligne(s)`)

  if (type === "occupation") {
    const lignes = c.db.all(
      `SELECT b.code, b.nom, b.cite, COUNT(c.numero) AS chambres, COALESCE(SUM(c.capacite), 0) AS lits,
         (SELECT COUNT(*) FROM dossiers d JOIN chambres cc ON cc.numero = d.chambre WHERE cc.batiment = b.code AND d.annee = ?) AS occupes
       FROM batiments b LEFT JOIN chambres c ON c.batiment = b.code
       ${batiment ? "WHERE b.code = ?" : ""} GROUP BY b.code ORDER BY b.code`,
      annee, ...paramsBat,
    )
    tracer(lignes.length)
    return { titre: `Occupation ${annee}`, entetes: ["Bâtiment", "Nom", "Cité", "Chambres", "Lits", "Occupés", "Taux"], lignes: lignes.map((x) => [x.code, x.nom, x.cite, String(x.chambres), String(x.lits), String(x.occupes), `${x.lits ? Math.round((x.occupes / x.lits) * 100) : 0}%`]), genereLe }
  }

  if (type === "recettes") {
    const lignes = c.db.all(
      `SELECT p.ref, p.recu, p.dossier, d.prenom, d.nom, p.montant, p.moyen, p.statut, p.created_at
       FROM paiements p JOIN dossiers d ON d.numero = p.dossier LEFT JOIN chambres ch ON ch.numero = d.chambre
       WHERE d.annee = ?${filtreBat} ORDER BY p.created_at DESC`,
      annee, ...paramsBat,
    )
    tracer(lignes.length)
    return { titre: `Recettes ${annee}`, entetes: ["Réf.", "Reçu", "Dossier", "Étudiant", "Montant", "Moyen", "Statut", "Date"], lignes: lignes.map((x) => [x.ref, x.recu, x.dossier, `${x.prenom} ${x.nom}`.trim(), String(x.montant), x.moyen, x.statut, x.created_at]), genereLe }
  }

  if (type === "creances") {
    const lignes = c.db.all(
      `SELECT d.numero, d.prenom, d.nom, d.chambre, d.total,
         (SELECT COALESCE(SUM(p.montant), 0) FROM paiements p WHERE p.dossier = d.numero AND p.statut = 'Confirmé') AS paye
       FROM dossiers d LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE d.annee = ?${filtreBat} ORDER BY d.numero`,
      annee, ...paramsBat,
    ).filter((x) => x.total > x.paye)
    tracer(lignes.length)
    return { titre: `Créances ${annee}`, entetes: ["Dossier", "Étudiant", "Chambre", "Dû", "Payé", "Solde"], lignes: lignes.map((x) => [x.numero, `${x.prenom} ${x.nom}`.trim(), x.chambre ?? "—", String(x.total), String(x.paye), String(x.total - x.paye)]), genereLe }
  }

  const lignes = c.db.all(
    `SELECT d.numero, d.prenom, d.nom, d.matricule, d.chambre, d.statut, d.total,
       (SELECT COALESCE(SUM(p.montant), 0) FROM paiements p WHERE p.dossier = d.numero AND p.statut = 'Confirmé') AS paye
     FROM dossiers d LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE d.annee = ?${filtreBat} ORDER BY d.numero`,
    annee, ...paramsBat,
  )
  tracer(lignes.length)
  return { titre: `Liste nominative ${annee}`, entetes: ["Dossier", "Étudiant", "Matricule", "Chambre", "Statut", "Dû", "Payé"], lignes: lignes.map((x) => [x.numero, `${x.prenom} ${x.nom}`.trim(), x.matricule, x.chambre ?? "—", x.statut, String(x.total), String(x.paye)]), genereLe }
})

// ── Grand livre par dossier ────────────────────────────────

function chargeItem(r: Record<string, any>): ChargeItem {
  return { id: String(r.id), dossier: r.dossier, type: r.type, libelle: r.libelle, montant: r.montant, statut: r.statut, echeance: r.echeance ?? undefined, reference: r.reference ?? undefined, createdAt: r.created_at }
}

route("GET", "/pilotage/grand-livre/:dossier", COMPTA, (c): GrandLivreData => {
  const d = c.db.get("SELECT * FROM dossiers WHERE numero = ?", c.params.dossier)
  if (!d) fail(404, "Dossier introuvable.")
  journaliserAcces(c, "lecture", "grand livre", d.numero)
  const charges = c.db.all("SELECT * FROM charges WHERE dossier = ? ORDER BY created_at DESC", d.numero).map(chargeItem)
  const paiements = c.db.all("SELECT * FROM paiements WHERE dossier = ? ORDER BY created_at DESC", d.numero)
  const totalCharges = charges.filter((x) => x.statut !== "Annulé").reduce((s, x) => s + x.montant, 0)
  const totalDu = d.total + totalCharges
  const totalPaye = paiements.filter((p) => p.statut === "Confirmé").reduce((s, p) => s + p.montant, 0)
  const dixieme = Math.round(d.total / 10)
  const echeancier = Array.from({ length: 10 }, (_, i) => {
    const date = new Date(`${d.created_at.replace(" ", "T")}Z`)
    date.setMonth(date.getMonth() + i)
    const montantCumule = dixieme * (i + 1)
    return { echeance: date.toISOString().slice(0, 10), montant: dixieme, statut: totalPaye >= montantCumule ? "Payé" : "À payer" }
  })
  return {
    dossier: d.numero, etudiant: `${d.prenom} ${d.nom}`.trim(), matricule: d.matricule, chambre: d.chambre ?? undefined,
    totalDu, totalPaye, solde: totalDu - totalPaye, charges,
    paiements: paiements.map((p) => ({ ref: p.ref, montant: p.montant, statut: p.statut, moyen: p.moyen, recu: p.recu, date: p.created_at, providerRef: p.provider_ref ?? undefined })),
    echeancier,
  }
})

route("POST", "/pilotage/charges", COMPTA, (c) => {
  const dossier = str(c.body.dossier, "Dossier", 40)
  if (!c.db.get("SELECT 1 FROM dossiers WHERE numero = ?", dossier)) fail(404, "Dossier introuvable.")
  const type = oneOf(c.body.type, ["Pénalité", "Dommage", "Caution", "Remboursement", "Ajustement", "Autre"] as const, "Type")
  const libelle = str(c.body.libelle, "Libellé", 160)
  const montant = int(c.body.montant, "Montant", 1, 10_000_000)
  const echeance = optStr(c.body.echeance, 10)
  const reference = optStr(c.body.reference, 80)
  const id = Number(c.db.run("INSERT INTO charges (dossier, type, libelle, montant, echeance, reference, cree_par) VALUES (?, ?, ?, ?, ?, ?, ?)", dossier, type, libelle, montant, echeance, reference, c.user.id).lastInsertRowid)
  audit(c, "Charge ajoutée", `${dossier} · ${libelle} · ${montant.toLocaleString("fr-FR")} FCFA`)
  return chargeItem(c.db.get("SELECT * FROM charges WHERE id = ?", id)!)
})

route("PATCH", "/pilotage/charges/:id", COMPTA, (c) => {
  const ch = c.db.get("SELECT * FROM charges WHERE id = ?", Number(c.params.id))
  if (!ch) fail(404, "Charge introuvable.")
  const statut = oneOf(c.body.statut, ["À payer", "Payé", "Annulé"] as const, "Statut")
  c.db.run("UPDATE charges SET statut = ? WHERE id = ?", statut, ch.id)
  audit(c, "Charge mise à jour", `${ch.dossier} · ${ch.libelle} · ${statut}`)
  return chargeItem(c.db.get("SELECT * FROM charges WHERE id = ?", ch.id)!)
})

// ── Clés / check-in / check-out ────────────────────────────

function cleItem(r: Record<string, any>): CleItem {
  return {
    id: String(r.id), dossier: r.dossier, etudiant: `${r.prenom} ${r.nom}`.trim(), chambre: r.chambre ?? undefined,
    numeroCle: r.numero_cle, type: r.type, remiseLe: r.remise_le ?? undefined, restitutionLe: r.restitution_le ?? undefined,
    etat: r.etat, caution: r.caution,
  }
}
const CLE_SELECT = `SELECT k.*, d.prenom, d.nom, d.chambre, ch.batiment FROM cles k
  JOIN dossiers d ON d.numero = k.dossier LEFT JOIN chambres ch ON ch.numero = d.chambre`

route("GET", "/pilotage/cles", TERRAIN, (c) => {
  const batiment = batimentDemande(c)
  return c.db.all(`${CLE_SELECT} ${batiment ? "WHERE ch.batiment = ?" : ""} ORDER BY k.created_at DESC`, ...(batiment ? [batiment] : [])).map(cleItem)
})

route("POST", "/pilotage/cles", TERRAIN, (c) => {
  const dossier = str(c.body.dossier, "Dossier", 40)
  const d = c.db.get("SELECT d.numero, d.chambre, ch.batiment FROM dossiers d LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE d.numero = ?", dossier)
  if (!d?.chambre) fail(404, "Ce dossier n'a pas de chambre.")
  if (c.user.role === "CONCIERGE" && d.batiment !== perimetre(c)) fail(403, "Cette chambre n'est pas dans votre bâtiment.")
  const numeroCle = str(c.body.numeroCle, "Numéro de clé", 40)
  const type = oneOf(c.body.type ?? "Chambre", ["Chambre", "Portail", "Casier", "Autre"] as const, "Type")
  const caution = int(c.body.caution ?? 0, "Caution", 0, 1_000_000)
  const id = Number(c.db.run("INSERT INTO cles (dossier, numero_cle, type, remise_le, caution) VALUES (?, ?, ?, datetime('now'), ?)", dossier, numeroCle, type, caution).lastInsertRowid)
  audit(c, "Clé remise", `${dossier} · ${numeroCle} · caution ${caution.toLocaleString("fr-FR")} FCFA`)
  return cleItem(c.db.get(`${CLE_SELECT} WHERE k.id = ?`, id)!)
})

route("PATCH", "/pilotage/cles/:id", TERRAIN, (c) => {
  const k = c.db.get(`${CLE_SELECT} WHERE k.id = ?`, Number(c.params.id))
  if (!k) fail(404, "Clé introuvable.")
  if (c.user.role === "CONCIERGE" && k.batiment !== perimetre(c)) fail(403, "Cette clé n'est pas dans votre bâtiment.")
  const action = oneOf(c.body.action, ["restituer", "etat"] as const, "Action")
  if (action === "restituer") c.db.run("UPDATE cles SET restitution_le = datetime('now'), etat = ? WHERE id = ?", optStr(c.body.etat, 40) ?? "Restituée", k.id)
  else c.db.run("UPDATE cles SET etat = ? WHERE id = ?", oneOf(c.body.etat, ["Remise", "Restituée", "Perdue", "Endommagée"] as const, "État"), k.id)
  audit(c, "Clé mise à jour", `${k.dossier} · ${k.numero_cle} · ${action}`)
  return cleItem(c.db.get(`${CLE_SELECT} WHERE k.id = ?`, k.id)!)
})

// ── Maintenance avec SLA et satisfaction ───────────────────

route("GET", "/pilotage/maintenance", ACCES.infrastructures, (c) => {
  const batiment = c.user.role === "CONCIERGE" ? `Bâtiment ${perimetre(c)}` : null
  const maintenant = new Date().toISOString().slice(0, 16).replace("T", " ")
  return c.db.all(`SELECT * FROM tickets ${batiment ? "WHERE cite = ?" : ""} ORDER BY created_at DESC`, ...(batiment ? [batiment] : [])).map((t): MaintenanceSlaItem => ({
    id: String(t.id), titre: t.titre, cite: t.cite, priorite: t.priorite, statut: t.statut, assigneA: t.assigne_a,
    slaCible: t.sla_cible ?? undefined, enRetard: !!t.sla_cible && !t.resolu_le && t.sla_cible < maintenant,
    satisfaction: t.satisfaction ?? undefined, satisfactionCommentaire: t.satisfaction_commentaire ?? undefined,
    creeLe: t.created_at, resoluLe: t.resolu_le ?? undefined,
  }))
})

route("PATCH", "/pilotage/maintenance/:id", ACCES.infrastructures, (c) => {
  const t = c.db.get("SELECT * FROM tickets WHERE id = ?", Number(c.params.id))
  if (!t) fail(404, "Ticket introuvable.")
  if (c.user.role === "CONCIERGE" && t.cite !== `Bâtiment ${perimetre(c)}`) fail(403, "Ce ticket n'est pas dans votre bâtiment.")
  const sla = c.body.slaCible !== undefined ? optStr(c.body.slaCible, 16) : t.sla_cible
  const assigneId = c.body.assigneId !== undefined ? int(c.body.assigneId, "Assigné", 1, Number.MAX_SAFE_INTEGER) : t.assigne_id
  const statut = c.body.statut !== undefined ? oneOf(c.body.statut, ["Signalé", "Assigné", "En cours", "Résolu", "Fermé"] as const, "Statut") : t.statut
  const satisfaction = c.body.satisfaction !== undefined ? int(c.body.satisfaction, "Satisfaction", 1, 5) : t.satisfaction
  const commentaire = c.body.satisfactionCommentaire !== undefined ? optStr(c.body.satisfactionCommentaire, 500) : t.satisfaction_commentaire
  const resolu = statut === "Résolu" ? t.resolu_le ?? new Date().toISOString().slice(0, 19).replace("T", " ") : t.resolu_le
  c.db.run(
    "UPDATE tickets SET sla_cible = ?, assigne_id = ?, statut = ?, satisfaction = ?, satisfaction_commentaire = ?, resolu_le = ? WHERE id = ?",
    sla, assigneId, statut, satisfaction, commentaire, resolu, t.id,
  )
  audit(c, "Ticket piloté", `TKT-${String(t.id).padStart(3, "0")} · ${statut} · SLA ${sla ?? "—"}`)
  return { ok: true }
})

// ── Modèles de communication ───────────────────────────────

function modeleItem(r: Record<string, any>): ModeleMessageItem {
  return { id: String(r.id), nom: r.nom, canal: r.canal, sujet: r.sujet, message: r.message }
}

route("GET", "/pilotage/modeles", ACCES.notifications, (c) => c.db.all("SELECT * FROM modeles_message ORDER BY nom").map(modeleItem))

route("POST", "/pilotage/modeles", ACCES.notifications, (c) => {
  const nom = str(c.body.nom, "Nom", 80)
  const canal = oneOf(c.body.canal, ["SMS", "Email", "SMS + Email", "In-app"] as const, "Canal")
  const sujet = str(c.body.sujet, "Sujet", 160)
  const message = str(c.body.message, "Message", 2000)
  if (c.db.get("SELECT 1 FROM modeles_message WHERE nom = ?", nom)) fail(409, "Un modèle porte déjà ce nom.")
  const id = Number(c.db.run("INSERT INTO modeles_message (nom, canal, sujet, message) VALUES (?, ?, ?, ?)", nom, canal, sujet, message).lastInsertRowid)
  audit(c, "Modèle de message créé", nom)
  return modeleItem(c.db.get("SELECT * FROM modeles_message WHERE id = ?", id)!)
})

route("PATCH", "/pilotage/modeles/:id", ACCES.notifications, (c) => {
  const m = c.db.get("SELECT * FROM modeles_message WHERE id = ?", Number(c.params.id))
  if (!m) fail(404, "Modèle introuvable.")
  const nom = optStr(c.body.nom, 80) ?? m.nom
  const canal = c.body.canal !== undefined ? oneOf(c.body.canal, ["SMS", "Email", "SMS + Email", "In-app"] as const, "Canal") : m.canal
  const sujet = optStr(c.body.sujet, 160) ?? m.sujet
  const message = optStr(c.body.message, 2000) ?? m.message
  c.db.run("UPDATE modeles_message SET nom = ?, canal = ?, sujet = ?, message = ? WHERE id = ?", nom, canal, sujet, message, m.id)
  audit(c, "Modèle de message modifié", nom)
  return modeleItem(c.db.get("SELECT * FROM modeles_message WHERE id = ?", m.id)!)
})

route("DELETE", "/pilotage/modeles/:id", GESTION, (c) => {
  const m = c.db.get("SELECT * FROM modeles_message WHERE id = ?", Number(c.params.id))
  if (!m) fail(404, "Modèle introuvable.")
  c.db.run("DELETE FROM modeles_message WHERE id = ?", m.id)
  audit(c, "Modèle de message supprimé", m.nom)
  return { ok: true }
})

// ── Sécurité, conservation et journal d'accès ──────────────

function dureeConservation(c: Ctx) {
  const n = Number(c.db.get<{ value: string }>("SELECT value FROM settings WHERE key = 'conservationAnnees'")?.value ?? 7)
  return Number.isInteger(n) && n >= 1 && n <= 50 ? n : 7
}

// Ne pas rompre un dossier opérationnel, un recours en cours ni un historique financier.
const CONSERVATION_CIBLES = `FROM dossiers d
  WHERE d.created_at < datetime('now', ?) AND d.chambre IS NULL AND d.statut = 'Refusé'
    AND d.matricule <> ('ANON-' || d.numero)
    AND NOT EXISTS (SELECT 1 FROM recours r WHERE r.dossier = d.numero AND r.statut = 'Déposé')
    AND NOT EXISTS (
      SELECT 1 FROM votes v JOIN commission_sessions s ON s.id = v.session
      WHERE v.dossier = d.numero AND s.statut = 'En cours'
    )
    AND NOT EXISTS (SELECT 1 FROM paiements p WHERE p.dossier = d.numero)
    AND NOT EXISTS (SELECT 1 FROM charges ch WHERE ch.dossier = d.numero)`

route("GET", "/pilotage/securite", ADMIN, (c): SecuriteData => {
  const annees = dureeConservation(c)
  const eligibles = c.db.get<{ n: number }>(
    `SELECT COUNT(*) AS n ${CONSERVATION_CIBLES}`,
    `-${annees} years`,
  )!.n
  journaliserAcces(c, "lecture", "journal des accès")
  return {
    permissions: Object.entries(ACCES).map(([section, roles]) => ({ section, roles: [...roles] })),
    acces: c.db.all("SELECT * FROM acces_donnees ORDER BY created_at DESC, id DESC LIMIT 100").map((a) => ({
      id: String(a.id), acteur: a.acteur, action: a.action, ressource: a.ressource,
      reference: a.reference ?? undefined, createdAt: a.created_at,
    })),
    conservation: { annees, eligibles },
  }
})

route("POST", "/pilotage/conservation", ADMIN, (c) => {
  const annees = int(c.body.annees, "Années de conservation", 1, 50)
  c.db.tx(() => {
    c.db.run("INSERT INTO settings (key, value) VALUES ('conservationAnnees', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", String(annees))
    audit(c, "Durée de conservation modifiée", `${annees} ans`)
  })
  return { annees }
})

route("POST", "/pilotage/anonymiser", ADMIN, (c) => {
  if (c.body.confirmation !== "ANONYMISER") fail(400, "Confirmation explicite requise.")
  return c.db.tx(() => {
    const annees = dureeConservation(c)
    const cibles = c.db.all<{ numero: string }>(`SELECT d.numero ${CONSERVATION_CIBLES} ORDER BY d.numero`, `-${annees} years`)
    for (const x of cibles) {
      c.db.run(
        `UPDATE dossiers SET user_id = NULL, nom = 'Pseudonymisé', prenom = '', matricule = 'ANON-' || numero,
           telephone = NULL, email = NULL, date_naissance = NULL, lieu_naissance = NULL, adresse = NULL, fiche = NULL,
           faculte = NULL, niveau = NULL, type_etudiant = NULL, ville = '', distance_km = 0,
           boursier = 0, handicap = 0, score = 0, rang_loterie = NULL, commission_statut = NULL
         WHERE numero = ?`,
        x.numero,
      )
      audit(c, "Dossier pseudonymisé", x.numero)
    }
    audit(c, "Pseudonymisation de conservation", `${cibles.length} dossier(s) refusé(s) de plus de ${annees} ans`)
    // Le numéro de dossier reste la clé des événements, documents et journaux.
    // Aucun compte, fichier ni document signé n'est détruit par cette opération.
    return {
      anonymises: cibles.length, // compatibilité avec le client existant
      pseudonymises: cibles.length,
      liensConserves: ["Numéro de dossier et historiques liés", "Comptes et fichiers", "Documents signés et journaux d'audit"],
    }
  })
})

// ── Journal d'audit filtrable ─────────────────────────────

route("GET", "/pilotage/audit", ADMIN, (c): AuditDonnees => {
  const conditions: string[] = []
  const params: (string | number)[] = []
  const acteur = optStr(c.url.searchParams.get("acteur"), 120)
  const action = optStr(c.url.searchParams.get("action"), 120)
  const module = optStr(c.url.searchParams.get("module"), 60)
  const dossier = optStr(c.url.searchParams.get("dossier"), 60)
  const debut = optStr(c.url.searchParams.get("debut"), 10)
  const fin = optStr(c.url.searchParams.get("fin"), 10)
  if (acteur) { conditions.push("acteur = ?"); params.push(acteur) }
  if (action) { conditions.push("action LIKE ?"); params.push(`%${action}%`) }
  if (module) { conditions.push("(action LIKE ? OR detail LIKE ?)"); params.push(`%${module}%`, `%${module}%`) }
  if (dossier) { conditions.push("detail LIKE ?"); params.push(`%${dossier}%`) }
  if (debut) { conditions.push("date(created_at) >= date(?)"); params.push(debut) }
  if (fin) { conditions.push("date(created_at) <= date(?)"); params.push(fin) }
  const items = c.db.all(
    `SELECT * FROM audit_log ${conditions.length ? "WHERE " + conditions.join(" AND ") : ""} ORDER BY created_at DESC, id DESC LIMIT 500`,
    ...params,
  ).map((a) => ({ id: a.id, date: fmtDate(a.created_at), heure: fmtHeure(a.created_at), acteur: a.acteur, action: a.action, detail: a.detail }))
  journaliserAcces(c, "export/lecture", "journal d'audit", conditions.length ? JSON.stringify(params) : "tous")
  return {
    items,
    acteurs: c.db.all<{ acteur: string }>("SELECT DISTINCT acteur FROM audit_log ORDER BY acteur").map((x) => x.acteur),
    actions: c.db.all<{ action: string }>("SELECT DISTINCT action FROM audit_log ORDER BY action").map((x) => x.action),
  }
})
