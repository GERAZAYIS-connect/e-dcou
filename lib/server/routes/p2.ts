// Services P2 : coffre-fort documentaire, front desk, attente/loterie, colocation,
// incidents de résidence, inventaire des actifs et besoins spécifiques.

import { audit, fail, int, oneOf, optStr, perimetre, route, str, type Ctx } from "../http"
import { attribuerChambre, getDossierRow } from "../domain"
import { signerPayload } from "../signature"
import type {
  ActifItem, AttenteItem, BesoinSpecifiqueItem, ColisItem, ColocationItem, DocumentCoffreItem,
  IncidentItem, RendezVousItem, Role, VisiteurItem,
} from "../../types"

const GESTION: Role[] = ["ADMIN", "GESTIONNAIRE"]
const TERRAIN: Role[] = ["ADMIN", "GESTIONNAIRE", "CONCIERGE"]
const COLOC: Role[] = ["ADMIN", "GESTIONNAIRE"]

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ")
function scopeBatiment(c: Ctx): string {
  return c.user.role === "CONCIERGE" ? perimetre(c) ?? "" : optStr(c.url.searchParams.get("batiment"), 2)?.toUpperCase() ?? ""
}
function dossierEtudiant(c: Ctx) {
  return c.db.get(
    `SELECT d.*, ch.batiment FROM dossiers d LEFT JOIN chambres ch ON ch.numero = d.chambre
     WHERE d.user_id = ? AND d.chambre IS NOT NULL ORDER BY d.created_at DESC LIMIT 1`,
    c.user.id,
  )
}
function dossierAutorise(c: Ctx, numero: string) {
  const d = c.db.get(
    `SELECT d.*, ch.batiment FROM dossiers d LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE d.numero = ?`,
    numero,
  )
  if (!d) fail(404, "Dossier introuvable.")
  if (c.user.role === "ETUDIANT" && d.user_id !== c.user.id) fail(403, "Ce dossier ne vous appartient pas.")
  if (c.user.role === "CONCIERGE" && d.batiment !== perimetre(c)) fail(403, "Ce dossier n'est pas dans votre bâtiment.")
  return d
}
function verifierObjet(c: Ctx, dossier: string | null) {
  if (dossier) dossierAutorise(c, dossier)
}

// ── Coffre-fort documentaire ──────────────────────────────

const DOC_SELECT = `SELECT dc.*, d.prenom, d.nom, u.prenom AS signe_prenom, u.nom AS signe_nom
  FROM documents_coffre dc JOIN dossiers d ON d.numero = dc.dossier
  LEFT JOIN users u ON u.id = dc.signe_par`

function docItem(r: Record<string, any>): DocumentCoffreItem {
  return {
    id: String(r.id), dossier: r.dossier, etudiant: `${r.prenom} ${r.nom}`.trim(), nom: r.nom, type: r.type,
    version: r.version, statut: r.statut, fileId: r.file_id ?? undefined, signature: r.signature ?? undefined,
    signePar: [r.signe_prenom, r.signe_nom].filter(Boolean).join(" ") || undefined,
    signeLe: r.signe_le ?? undefined, createdAt: r.created_at,
  }
}

route("GET", "/p2/documents", "auth", (c) => {
  if (c.staff && !["ADMIN", "GESTIONNAIRE", "CONCIERGE"].includes(c.user.role)) fail(403, "Votre rôle ne permet pas cette action.")
  const batiment = c.user.role === "CONCIERGE" ? perimetre(c) : null
  const where = c.user.role === "ETUDIANT" ? "d.user_id = ?" : batiment ? "ch.batiment = ?" : "1=1"
  const params = c.user.role === "ETUDIANT" ? [c.user.id] : batiment ? [batiment] : []
  return c.db
    .all(
      `SELECT dc.*, d.prenom, d.nom, ch.batiment, u.prenom AS signe_prenom, u.nom AS signe_nom
       FROM documents_coffre dc JOIN dossiers d ON d.numero = dc.dossier
       LEFT JOIN chambres ch ON ch.numero = d.chambre LEFT JOIN users u ON u.id = dc.signe_par
       WHERE ${where} ORDER BY dc.created_at DESC`,
      ...params,
    )
    .map(docItem)
})

route("POST", "/p2/documents", "auth", (c) => {
  if (c.staff && !["ADMIN", "GESTIONNAIRE", "CONCIERGE"].includes(c.user.role)) fail(403, "Votre rôle ne permet pas cette action.")
  const dossier = str(c.body.dossier, "Dossier", 40)
  dossierAutorise(c, dossier)
  const nom = str(c.body.nom, "Nom", 160)
  const type = oneOf(c.body.type, ["Attestation", "Contrat", "Quittance", "Convocation", "Autorisation", "Autre"] as const, "Type")
  const fileId = optStr(c.body.fileId, 40)
  if (fileId && !c.db.get("SELECT 1 FROM files WHERE id = ?", fileId)) fail(400, "Fichier invalide.")
  const version = (c.db.get<{ n: number }>("SELECT COALESCE(MAX(version), 0) AS n FROM documents_coffre WHERE dossier = ? AND nom = ?", dossier, nom)!.n) + 1
  const id = Number(
    c.db.run("INSERT INTO documents_coffre (dossier, nom, type, version, file_id) VALUES (?, ?, ?, ?, ?)", dossier, nom, type, version, fileId).lastInsertRowid,
  )
  audit(c, "Document déposé au coffre", `${dossier} · ${nom} v${version}`)
  return docItem(c.db.get(`${DOC_SELECT} WHERE dc.id = ?`, id)!)
})

route("POST", "/p2/documents/:id/signer", "auth", (c) => {
  const doc = c.db.get(`${DOC_SELECT} WHERE dc.id = ?`, Number(c.params.id))
  if (!doc) fail(404, "Document introuvable.")
  dossierAutorise(c, doc.dossier)
  if (doc.statut === "Signé") fail(409, "Document déjà signé.")
  const signature = signerPayload(c.db, `DOC|${doc.id}|${doc.dossier}|${doc.nom}|${doc.version}|${doc.file_id ?? ""}`)
  c.db.run("UPDATE documents_coffre SET statut = 'Signé', signature = ?, signe_par = ?, signe_le = ?, updated_at = datetime('now') WHERE id = ?", signature, c.user.id, now(), doc.id)
  audit(c, "Document signé", `${doc.dossier} · ${doc.nom} v${doc.version}`)
  return docItem(c.db.get(`${DOC_SELECT} WHERE dc.id = ?`, doc.id)!)
})

// ── Front desk ──────────────────────────────────────────

route("GET", "/p2/front-desk", TERRAIN, (c) => {
  const batiment = scopeBatiment(c)
  const filtre = batiment ? " AND ch.batiment = ?" : ""
  const params = batiment ? [batiment] : []
  return {
    visiteurs: c.db.all(`SELECT v.* FROM visiteurs v LEFT JOIN dossiers d ON d.numero = v.dossier LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE 1=1${filtre} ORDER BY v.entree_le DESC LIMIT 100`, ...params).map((v): VisiteurItem => ({ id: String(v.id), nom: v.nom, telephone: v.telephone ?? undefined, motif: v.motif, dossier: v.dossier ?? undefined, badge: v.badge ?? undefined, entreeLe: v.entree_le, sortieLe: v.sortie_le ?? undefined })),
    colis: c.db.all(`SELECT co.* FROM colis co LEFT JOIN dossiers d ON d.numero = co.dossier LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE 1=1${filtre} ORDER BY co.recu_le DESC LIMIT 100`, ...params).map((x): ColisItem => ({ id: String(x.id), dossier: x.dossier ?? undefined, description: x.description, recuLe: x.recu_le, retireLe: x.retire_le ?? undefined, retirePar: x.retire_par ?? undefined })),
    rendezVous: c.db.all(`SELECT rv.* FROM rendez_vous rv LEFT JOIN dossiers d ON d.numero = rv.dossier LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE 1=1${filtre} ORDER BY rv.date DESC, rv.heure`, ...params).map((x): RendezVousItem => ({ id: String(x.id), dossier: x.dossier ?? undefined, motif: x.motif, date: x.date, heure: x.heure, statut: x.statut })),
    residents: c.db.all(`SELECT DISTINCT u.id, u.prenom, u.nom, u.matricule, d.chambre FROM dossiers d JOIN users u ON u.id = d.user_id JOIN chambres ch ON ch.numero = d.chambre WHERE d.chambre IS NOT NULL${filtre} ORDER BY d.chambre`, ...params).map((x) => ({ userId: x.id, nom: `${x.prenom} ${x.nom}`.trim(), matricule: x.matricule, chambre: x.chambre })),
  }
})

route("POST", "/p2/visiteurs", TERRAIN, (c) => {
  const dossier = optStr(c.body.dossier, 40)
  if (dossier) dossierAutorise(c, dossier)
  const id = Number(c.db.run("INSERT INTO visiteurs (nom, telephone, motif, dossier, badge) VALUES (?, ?, ?, ?, ?)", str(c.body.nom, "Nom", 120), optStr(c.body.telephone, 30), str(c.body.motif, "Motif", 200), dossier, optStr(c.body.badge, 40)).lastInsertRowid)
  audit(c, "Visiteur enregistré", `${c.body.nom} · ${c.body.motif}`)
  return { id }
})
route("PATCH", "/p2/visiteurs/:id", TERRAIN, (c) => {
  const v = c.db.get("SELECT * FROM visiteurs WHERE id = ?", Number(c.params.id))
  if (!v) fail(404, "Visiteur introuvable.")
  verifierObjet(c, v.dossier)
  c.db.run("UPDATE visiteurs SET sortie_le = datetime('now') WHERE id = ? AND sortie_le IS NULL", Number(c.params.id))
  return { ok: true }
})
route("POST", "/p2/colis", TERRAIN, (c) => {
  const dossier = optStr(c.body.dossier, 40)
  if (dossier) dossierAutorise(c, dossier)
  const id = Number(c.db.run("INSERT INTO colis (dossier, description) VALUES (?, ?)", dossier, str(c.body.description, "Description", 200)).lastInsertRowid)
  return { id }
})
route("PATCH", "/p2/colis/:id", TERRAIN, (c) => {
  const x = c.db.get("SELECT * FROM colis WHERE id = ?", Number(c.params.id))
  if (!x) fail(404, "Colis introuvable.")
  verifierObjet(c, x.dossier)
  c.db.run("UPDATE colis SET retire_le = datetime('now'), retire_par = ? WHERE id = ? AND retire_le IS NULL", str(c.body.retirePar, "Retiré par", 120), Number(c.params.id))
  return { ok: true }
})
route("POST", "/p2/rendez-vous", TERRAIN, (c) => {
  const dossier = optStr(c.body.dossier, 40)
  if (dossier) dossierAutorise(c, dossier)
  const id = Number(c.db.run("INSERT INTO rendez_vous (dossier, motif, date, heure) VALUES (?, ?, ?, ?)", dossier, str(c.body.motif, "Motif", 200), str(c.body.date, "Date", 10), str(c.body.heure, "Heure", 5)).lastInsertRowid)
  return { id }
})
route("PATCH", "/p2/rendez-vous/:id", TERRAIN, (c) => {
  const rv = c.db.get("SELECT * FROM rendez_vous WHERE id = ?", Number(c.params.id))
  if (!rv) fail(404, "Rendez-vous introuvable.")
  verifierObjet(c, rv.dossier)
  c.db.run("UPDATE rendez_vous SET statut = ? WHERE id = ?", oneOf(c.body.statut, ["Programmé", "Honoré", "Annulé"] as const, "Statut"), Number(c.params.id))
  return { ok: true }
})

// ── Liste d'attente, loterie et choix de chambre ─────────

route("GET", "/p2/attente", GESTION, (c) => {
  const items: AttenteItem[] = c.db.all(
    `SELECT d.*, ch.batiment FROM dossiers d LEFT JOIN chambres ch ON ch.numero = d.chambre
     WHERE d.statut = 'Retenu' AND d.chambre IS NULL ORDER BY d.rang_loterie IS NULL, d.rang_loterie, d.score DESC, d.numero`,
  ).map((d) => ({ numero: d.numero, etudiant: `${d.prenom} ${d.nom}`.trim(), matricule: d.matricule, score: d.score, rangLoterie: d.rang_loterie ?? undefined, typeChambre: d.type_chambre, cite: d.cite, chambre: d.chambre ?? undefined }))
  const chambres = c.db.all(
    `SELECT c.numero, c.batiment, c.bloc, c.capacite, c.maintenance,
       (SELECT COUNT(*) FROM dossiers x WHERE x.chambre = c.numero) AS occupees
     FROM chambres c ORDER BY c.batiment, c.numero`,
  ).map((x) => ({ numero: x.numero, batiment: x.batiment, bloc: x.bloc, libres: x.maintenance ? 0 : Math.max(0, x.capacite - x.occupees), maintenance: !!x.maintenance }))
  return { items, chambres }
})

route("POST", "/p2/loterie", GESTION, (c) => {
  const dossiers = c.db.all<{ numero: string }>("SELECT numero FROM dossiers WHERE statut = 'Retenu' AND chambre IS NULL ORDER BY numero")
  for (let i = dossiers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[dossiers[i], dossiers[j]] = [dossiers[j], dossiers[i]]
  }
  c.db.tx(() => dossiers.forEach((d, i) => c.db.run("UPDATE dossiers SET rang_loterie = ? WHERE numero = ?", i + 1, d.numero)))
  audit(c, "Loterie de logement", `${dossiers.length} dossier(s) tiré(s)`)
  return { tires: dossiers.length }
})

route("POST", "/p2/attribuer/:numero", GESTION, (c) => {
  const numero = c.params.numero
  getDossierRow(c.db, numero)
  const chambre = str(c.body.chambre, "Chambre", 20)
  c.db.tx(() => attribuerChambre(c.db, numero, chambre, `${c.user.prenom} ${c.user.nom}`.trim()))
  audit(c, "Chambre attribuée depuis la liste d'attente", `${numero} → ${chambre}`)
  return { ok: true }
})

// ── Colocation / roommate matching ──────────────────────

const COLOC_SELECT = `SELECT dc.*, d.prenom, d.nom, d.matricule FROM demandes_colocation dc JOIN dossiers d ON d.numero = dc.dossier`
function colocItem(r: Record<string, any>): ColocationItem {
  return { id: String(r.id), dossier: r.dossier, etudiant: `${r.prenom} ${r.nom}`.trim(), matricule: r.matricule, camaradeMatricule: r.camarade_matricule, message: r.message, statut: r.statut, createdAt: r.created_at }
}
route("GET", "/p2/colocations", "auth", (c) => {
  if (c.user.role === "ETUDIANT") return c.db.all(`${COLOC_SELECT} WHERE dc.user_id = ? ORDER BY dc.created_at DESC`, c.user.id).map(colocItem)
  const batiment = c.user.role === "CONCIERGE" ? perimetre(c) : null
  return c.db.all(`${COLOC_SELECT} ${batiment ? "WHERE dc.dossier IN (SELECT d.numero FROM dossiers d JOIN chambres ch ON ch.numero=d.chambre WHERE ch.batiment = ?)" : ""} ORDER BY dc.created_at DESC`, ...(batiment ? [batiment] : [])).map(colocItem)
})
route("POST", "/p2/colocations", ["ETUDIANT"], (c) => {
  const d = dossierEtudiant(c)
  if (!d) fail(409, "La colocation est réservée aux résidents disposant d'une chambre.")
  const camarade = str(c.body.camaradeMatricule, "Matricule du camarade", 20).toUpperCase()
  if (!c.db.get("SELECT 1 FROM users WHERE matricule = ? AND role = 'ETUDIANT' AND actif = 1", camarade)) fail(404, "Camarade introuvable.")
  if (camarade === c.user.matricule) fail(400, "Vous ne pouvez pas vous désigner vous-même.")
  if (c.db.get("SELECT 1 FROM demandes_colocation WHERE user_id = ? AND statut = 'En attente'", c.user.id)) fail(409, "Une demande est déjà en attente.")
  const id = Number(c.db.run("INSERT INTO demandes_colocation (user_id, dossier, camarade_matricule, message) VALUES (?, ?, ?, ?)", c.user.id, d.numero, camarade, optStr(c.body.message, 500) ?? "").lastInsertRowid)
  return colocItem(c.db.get(`${COLOC_SELECT} WHERE dc.id = ?`, id)!)
})
route("PATCH", "/p2/colocations/:id", COLOC, (c) => {
  c.db.run("UPDATE demandes_colocation SET statut = ? WHERE id = ?", oneOf(c.body.statut, ["Approuvée", "Refusée"] as const, "Statut"), Number(c.params.id))
  return { ok: true }
})

// ── Incidents et vie résidentielle ──────────────────────

function incidentItem(r: Record<string, any>): IncidentItem {
  return { id: String(r.id), dossier: r.dossier ?? undefined, etudiant: r.prenom ? `${r.prenom} ${r.nom}`.trim() : undefined, type: r.type, gravite: r.gravite, description: r.description, statut: r.statut, suivi: r.suivi ?? undefined, createdAt: r.created_at }
}
const INC_SELECT = `SELECT i.*, d.prenom, d.nom FROM incidents_residence i LEFT JOIN dossiers d ON d.numero = i.dossier`
route("GET", "/p2/incidents", "auth", (c) => {
  if (c.user.role === "ETUDIANT") return c.db.all(`${INC_SELECT} WHERE i.user_id = ? ORDER BY i.created_at DESC`, c.user.id).map(incidentItem)
  const batiment = c.user.role === "CONCIERGE" ? perimetre(c) : null
  return c.db.all(`${INC_SELECT} ${batiment ? "WHERE i.dossier IN (SELECT d.numero FROM dossiers d JOIN chambres ch ON ch.numero=d.chambre WHERE ch.batiment = ?)" : ""} ORDER BY i.created_at DESC`, ...(batiment ? [batiment] : [])).map(incidentItem)
})
route("POST", "/p2/incidents", "auth", (c) => {
  const d = c.user.role === "ETUDIANT" ? dossierEtudiant(c) : dossierAutorise(c, str(c.body.dossier, "Dossier", 40))
  const type = oneOf(c.body.type, ["Conflit", "Sécurité", "Bien-être", "Dégât", "Autre"] as const, "Type")
  const gravite = oneOf(c.body.gravite ?? "Normale", ["Basse", "Normale", "Haute", "Critique"] as const, "Gravité")
  const description = str(c.body.description, "Description", 2000)
  const id = Number(c.db.run("INSERT INTO incidents_residence (dossier, user_id, type, gravite, description) VALUES (?, ?, ?, ?, ?)", d?.numero ?? null, c.user.id, type, gravite, description).lastInsertRowid)
  audit(c, "Incident de résidence déclaré", `${d?.numero ?? "sans dossier"} · ${type} · ${gravite}`)
  return incidentItem(c.db.get(`${INC_SELECT} WHERE i.id = ?`, id)!)
})
route("PATCH", "/p2/incidents/:id", TERRAIN, (c) => {
  const i = c.db.get("SELECT * FROM incidents_residence WHERE id = ?", Number(c.params.id))
  if (!i) fail(404, "Incident introuvable.")
  verifierObjet(c, i.dossier)
  c.db.run("UPDATE incidents_residence SET statut = ?, suivi = ?, updated_at = datetime('now') WHERE id = ?", oneOf(c.body.statut, ["Ouvert", "Médiation", "Clos"] as const, "Statut"), optStr(c.body.suivi, 2000), i.id)
  return { ok: true }
})

// ── Inventaire des actifs ───────────────────────────────

function actifItem(r: Record<string, any>): ActifItem {
  return { id: String(r.id), batiment: r.batiment ?? undefined, chambre: r.chambre ?? undefined, nom: r.nom, categorie: r.categorie, numeroSerie: r.numero_serie ?? undefined, etat: r.etat, valeur: r.valeur, dateAcquisition: r.date_acquisition ?? undefined, garantieFin: r.garantie_fin ?? undefined, statut: r.statut, notes: r.notes ?? undefined }
}
route("GET", "/p2/actifs", TERRAIN, (c) => {
  const batiment = scopeBatiment(c)
  return c.db.all(`SELECT * FROM actifs ${batiment ? "WHERE batiment = ?" : ""} ORDER BY batiment, chambre, nom`, ...(batiment ? [batiment] : [])).map(actifItem)
})
route("POST", "/p2/actifs", TERRAIN, (c) => {
  const batiment = optStr(c.body.batiment, 2)?.toUpperCase() ?? null
  if (c.user.role === "CONCIERGE" && batiment !== perimetre(c)) fail(403, "Vous ne gérez que votre bâtiment.")
  const id = Number(c.db.run("INSERT INTO actifs (batiment, chambre, nom, categorie, numero_serie, etat, valeur, date_acquisition, garantie_fin, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", batiment, optStr(c.body.chambre, 20), str(c.body.nom, "Nom", 160), str(c.body.categorie, "Catégorie", 80), optStr(c.body.numeroSerie, 80), oneOf(c.body.etat ?? "Bon", ["Bon", "Usé", "Endommagé", "Hors service"] as const, "État"), int(c.body.valeur ?? 0, "Valeur", 0, 100_000_000), optStr(c.body.dateAcquisition, 10), optStr(c.body.garantieFin, 10), optStr(c.body.notes, 500)).lastInsertRowid)
  audit(c, "Actif ajouté à l'inventaire", `${c.body.nom} · ${batiment ?? "sans bâtiment"}`)
  return actifItem(c.db.get("SELECT * FROM actifs WHERE id = ?", id)!)
})
route("PATCH", "/p2/actifs/:id", TERRAIN, (c) => {
  const a = c.db.get("SELECT * FROM actifs WHERE id = ?", Number(c.params.id))
  if (!a) fail(404, "Actif introuvable.")
  if (c.user.role === "CONCIERGE" && a.batiment !== perimetre(c)) fail(403, "Cet actif n'est pas dans votre bâtiment.")
  c.db.run("UPDATE actifs SET etat = ?, statut = ?, notes = ? WHERE id = ?", oneOf(c.body.etat ?? a.etat, ["Bon", "Usé", "Endommagé", "Hors service"] as const, "État"), oneOf(c.body.statut ?? a.statut, ["En service", "En réparation", "Réformé", "Perdu"] as const, "Statut"), optStr(c.body.notes, 500) ?? a.notes, a.id)
  return actifItem(c.db.get("SELECT * FROM actifs WHERE id = ?", a.id)!)
})

// ── Besoins spécifiques / accessibilité ──────────────────

function besoinItem(r: Record<string, any>): BesoinSpecifiqueItem {
  return { id: String(r.id), dossier: r.dossier ?? undefined, etudiant: `${r.prenom} ${r.nom}`.trim(), type: r.type, description: r.description, contactUrgence: r.contact_urgence ?? undefined, statut: r.statut, createdAt: r.created_at }
}
const BESOIN_SELECT = `SELECT bs.*, u.prenom, u.nom FROM besoins_specifiques bs JOIN users u ON u.id = bs.user_id`
route("GET", "/p2/besoins", "auth", (c) => {
  if (c.user.role === "ETUDIANT") return c.db.all(`${BESOIN_SELECT} WHERE bs.user_id = ? ORDER BY bs.created_at DESC`, c.user.id).map(besoinItem)
  const batiment = c.user.role === "CONCIERGE" ? perimetre(c) : null
  return c.db.all(`${BESOIN_SELECT} ${batiment ? "WHERE bs.dossier IN (SELECT d.numero FROM dossiers d JOIN chambres ch ON ch.numero=d.chambre WHERE ch.batiment = ?)" : ""} ORDER BY bs.created_at DESC`, ...(batiment ? [batiment] : [])).map(besoinItem)
})
route("POST", "/p2/besoins", "auth", (c) => {
  const d = c.user.role === "ETUDIANT" ? dossierEtudiant(c) : c.body.dossier ? dossierAutorise(c, str(c.body.dossier, "Dossier", 40)) : null
  const type = oneOf(c.body.type, ["Handicap", "Animal d'assistance", "Santé", "Urgence", "Autre"] as const, "Type")
  const id = Number(c.db.run("INSERT INTO besoins_specifiques (user_id, dossier, type, description, contact_urgence) VALUES (?, ?, ?, ?, ?)", c.user.id, d?.numero ?? null, type, str(c.body.description, "Description", 2000), optStr(c.body.contactUrgence, 120)).lastInsertRowid)
  audit(c, "Besoin spécifique déclaré", `${type}${d ? ` · ${d.numero}` : ""}`)
  return besoinItem(c.db.get(`${BESOIN_SELECT} WHERE bs.id = ?`, id)!)
})
route("PATCH", "/p2/besoins/:id", TERRAIN, (c) => {
  const b = c.db.get("SELECT * FROM besoins_specifiques WHERE id = ?", Number(c.params.id))
  if (!b) fail(404, "Besoin introuvable.")
  verifierObjet(c, b.dossier)
  c.db.run("UPDATE besoins_specifiques SET statut = ? WHERE id = ?", oneOf(c.body.statut, ["En attente", "Pris en compte", "Clos"] as const, "Statut"), b.id)
  return { ok: true }
})
