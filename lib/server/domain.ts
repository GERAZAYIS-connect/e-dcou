// Lecture et règles métier partagées entre les routes.

import type { Db } from "./db"
import { fmtDate, fmtHeure, initiales, fail } from "./http"
import { sendMessage, simulationPaiementAutorisee } from "./providers"
import { AGE_MAX_DEFAUT, AGE_MIN_DEFAUT } from "../age"
import type {
  BatimentItem,
  ChambreItem,
  DossierRecord,
  DossierStatut,
  Parametres,
  TransactionRecord,
} from "../types"
import { ELEMENTS_ETAT_DES_LIEUX } from "../types"

// ── Paramètres ──────────────────────────────────────────────

export function getSetting<T>(d: Db, key: string): T {
  return JSON.parse(d.get<{ value: string }>("SELECT value FROM settings WHERE key = ?", key)!.value)
}

export function setSetting(d: Db, key: string, value: unknown) {
  d.run("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, JSON.stringify(value))
}

export function getParametres(d: Db): Parametres {
  type Campagne = Parametres["campagne"]
  const campagne = getSetting<Omit<Campagne, "ageMin" | "ageMax"> & Partial<Pick<Campagne, "ageMin" | "ageMax">>>(d, "campagne")
  const options = getSetting<Parametres["options"]>(d, "options")
  return {
    campagne: { ...campagne, ageMin: campagne.ageMin ?? AGE_MIN_DEFAUT, ageMax: campagne.ageMax ?? AGE_MAX_DEFAUT },
    tarifs: getSetting(d, "tarifs"),
    // La maquette 3D est affichée tant que l'administrateur ne l'a pas désactivée.
    options: { ...options, maquette3d: options.maquette3d !== false, paiementMomo: simulationPaiementAutorisee() && options.paiementMomo },
    etablissements: getSetting(d, "etablissements"),
  }
}

/** Date du jour à Douala (UTC+1) au format YYYY-MM-DD. */
export function dateDuJour(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(now)
}

/** Le dépôt n'est ouvert que si l'administrateur l'a activé et que la date du jour est dans la fenêtre. */
export function campagneEstOuverte(campagne: Parametres["campagne"], now = new Date()): boolean {
  if (!campagne.depotOuvert) return false
  const jour = dateDuJour(now)
  return jour >= String(campagne.dateDebut).slice(0, 10) && jour <= String(campagne.dateFin).slice(0, 10)
}

// ── Dossiers ────────────────────────────────────────────────

/** Sous-requête : fichier de la photo d'identité d'un dossier, si la pièce jointe est bien une image. */
export const photoSql = (numero: string) =>
  `(SELECT pp.file_id FROM pieces pp JOIN files ff ON ff.id = pp.file_id
     WHERE pp.dossier = ${numero} AND pp.nom LIKE '%photo%' AND ff.mime LIKE 'image/%' LIMIT 1)`

export function photoDe(d: Db, numero: string): string | undefined {
  return d.get<{ id: string | null }>(`SELECT ${photoSql("?")} AS id`, numero)?.id ?? undefined
}

const moyenLabels: Record<string, string> = { mtn: "MTN Mobile Money", orange: "Orange Money", banque: "Virement bancaire" }

export function payeDe(d: Db, numero: string): number {
  return d.get<{ s: number }>("SELECT COALESCE(SUM(montant), 0) AS s FROM paiements WHERE dossier = ? AND statut = 'Confirmé'", numero)!.s
}

export function toDossier(d: Db, r: Record<string, any>): DossierRecord {
  const ch = r.chambre
    ? d.get("SELECT c.numero, c.bloc, c.capacite, b.code, b.cite FROM chambres c JOIN batiments b ON b.code = c.batiment WHERE c.numero = ?", r.chambre)
    : undefined
  const rec = d.get("SELECT * FROM recours WHERE dossier = ?", r.numero)
  return {
    numero: r.numero,
    nom: r.nom,
    prenom: r.prenom,
    matricule: r.matricule,
    initiales: initiales(r.prenom, r.nom),
    photoId: photoDe(d, r.numero),
    cite: r.cite,
    typeChambre: r.type_chambre,
    date: fmtDate(r.created_at),
    statut: r.statut,
    score: r.score,
    telephone: r.telephone ?? undefined,
    email: r.email ?? undefined,
    dateNaissance: r.date_naissance ?? undefined,
    lieuNaissance: r.lieu_naissance ?? undefined,
    faculte: r.faculte ?? undefined,
    niveau: r.niveau ?? undefined,
    anneeAcademique: r.annee ?? undefined,
    adresseFamille: r.adresse ?? undefined,
    boursier: !!r.boursier,
    handicap: !!r.handicap,
    typeEtudiant: r.type_etudiant ?? undefined,
    ordre: Number(String(r.numero).split("-").pop()),
    fiche: r.fiche ? JSON.parse(r.fiche) : undefined,
    pieces: d
      .all("SELECT nom, statut, fichier, file_id FROM pieces WHERE dossier = ? ORDER BY id", r.numero)
      .map((p) => ({ nom: p.nom, statut: p.statut, fichier: p.fichier ?? undefined, fileId: p.file_id ?? undefined })),
    historique: d
      .all("SELECT * FROM dossier_events WHERE dossier = ? ORDER BY created_at DESC, id DESC", r.numero)
      .map((e) => ({ action: e.action, detail: e.detail ?? undefined, type: e.type ?? undefined, date: fmtDate(e.created_at), heure: fmtHeure(e.created_at) })),
    chambre: ch ? { numero: ch.numero, cite: ch.cite, batiment: ch.code, niveau: ch.bloc, capacite: ch.capacite } : undefined,
    paiement: {
      total: r.total,
      paye: payeDe(d, r.numero),
      echeance: fmtDate(getParametres(d).campagne.echeancePaiement),
      devise: "FCFA",
    },
    recours: rec
      ? { id: rec.id, dossier: r.numero, nom: r.nom, motif: rec.motif, statut: rec.statut, reponse: rec.reponse ?? undefined, date: fmtDate(rec.created_at) }
      : undefined,
  }
}

export function getDossierRow(d: Db, numero: string): Record<string, any> {
  return d.get("SELECT * FROM dossiers WHERE numero = ?", numero) ?? fail(404, `Dossier ${numero} introuvable.`)
}

export function addEvent(d: Db, numero: string, action: string, detail: string, type: string) {
  d.run("INSERT INTO dossier_events (dossier, action, detail, type) VALUES (?, ?, ?, ?)", numero, action, detail, type)
}

const transitionsAutorisees: Record<DossierStatut, DossierStatut[]> = {
  Soumis: ["En examen", "Refusé"],
  "En examen": ["Retenu", "Refusé", "Soumis"],
  Retenu: ["Refusé", "En examen"],
  Attribué: [],
  Refusé: ["En examen"],
}

/** Change le statut d'un dossier en respectant le circuit d'instruction, puis trace et notifie. */
export function changerStatut(d: Db, numero: string, statut: DossierStatut, motif: string) {
  const r = getDossierRow(d, numero)
  if (r.statut === statut) return
  if (!transitionsAutorisees[r.statut as DossierStatut].includes(statut))
    fail(409, `Un dossier « ${r.statut} » ne peut pas passer à « ${statut} ».${r.statut === "Attribué" ? " Libérez d'abord la chambre." : ""}`)
  if (statut === "En examen" && d.get("SELECT 1 FROM pieces WHERE dossier = ? AND statut = 'Refusé'", numero))
    fail(409, "Une pièce justificative est refusée : le dossier ne peut pas être transmis à la commission.")

  const commission = statut === "En examen" ? "À examiner" : statut === "Soumis" ? null : statut
  d.run("UPDATE dossiers SET statut = ?, commission_statut = ? WHERE numero = ?", statut, commission, numero)
  // Un réexamen repart de zéro : les anciens votes ne doivent pas peser sur la nouvelle délibération.
  if (statut === "En examen") d.run("DELETE FROM votes WHERE dossier = ?", numero)

  const libelles: Record<DossierStatut, string> = {
    Retenu: "Dossier retenu",
    Refusé: "Dossier refusé",
    "En examen": "Dossier transmis en examen",
    Attribué: "Chambre attribuée",
    Soumis: "Dossier remis à l'état soumis",
  }
  addEvent(d, numero, libelles[statut], motif, statut === "Refusé" ? "alerte" : "decision")
  notifier(d, r.user_id, "statut", `Dossier ${numero} : ${statut}`, motif, "Statut dossier")
  // Un dossier retenu reçoit aussitôt une chambre, sans intervention d'un agent.
  if (statut === "Retenu") attribuerAuto(d, numero)
}

// ── Attribution des chambres ────────────────────────────────

/** Attribue (ou réattribue) une chambre précise à un dossier retenu. À appeler dans une transaction. */
export function attribuerChambre(d: Db, numero: string, cible: string, par: string): { precedente: string | null } {
  const r = getDossierRow(d, numero)
  if (r.statut !== "Retenu" && r.statut !== "Attribué") fail(409, "Seul un dossier retenu par la commission peut recevoir une chambre.")
  const ch = d.get("SELECT c.*, b.cite, b.type, b.code FROM chambres c JOIN batiments b ON b.code = c.batiment WHERE c.numero = ?", cible)
  if (!ch) fail(404, `La chambre ${cible} n'existe pas dans le registre.`)
  if (ch.maintenance) fail(409, `La chambre ${cible} est en maintenance.`)
  // Vérification faite dans la transaction : le dernier lit ne peut pas être attribué deux fois.
  const occupee = d.get<{ n: number }>("SELECT COUNT(*) AS n FROM dossiers WHERE chambre = ? AND numero <> ?", cible, numero)!.n
  if (occupee >= ch.capacite) fail(409, `La chambre ${cible} est complète.`)
  if (ch.type === "Commune" && d.all("SELECT fiche FROM dossiers WHERE chambre = ? AND numero <> ?", cible, numero)
    .some((o) => !sexeDe(r) || sexeDe(o) !== sexeDe(r))) fail(409, "Cette chambre collective n’est pas compatible avec le dossier.")

  const total = getParametres(d).tarifs[ch.type as "Commune" | "Individuelle"]
  d.run(
    "UPDATE dossiers SET chambre = ?, statut = 'Attribué', commission_statut = 'Retenu', type_chambre = ?, total = ? WHERE numero = ?",
    cible, ch.type, total, numero,
  )
  const detail = `${ch.cite} · Bâtiment ${ch.code} · ${ch.bloc} · chambre ${ch.type === "Commune" ? "collective" : "individuelle"}`
  addEvent(d, numero, `Attribution de la chambre ${cible}`, `${detail} — ${par}`, "attribution")
  d.run(
    "INSERT INTO renouvellements (numero, dossier) VALUES (?, ?) ON CONFLICT(dossier) DO UPDATE SET statut = 'Non répondu', date_reponse = NULL",
    `RNV-${numero.slice(5)}`, numero,
  )
  // Ouvre l'état des lieux d'entrée (ou le rattache à la nouvelle chambre s'il n'est pas encore signé).
  const elements = JSON.stringify(ELEMENTS_ETAT_DES_LIEUX.map((e) => ({ ...e, etat: "Bon" })))
  d.run(
    `INSERT INTO etats_des_lieux (dossier, chambre, type, statut, elements) VALUES (?, ?, 'Entrée', 'Brouillon', ?)
     ON CONFLICT(dossier, type) DO UPDATE SET chambre = excluded.chambre, updated_at = datetime('now')
     WHERE etats_des_lieux.signe_etudiant_le IS NULL AND etats_des_lieux.signe_agent_le IS NULL`,
    numero, cible, elements,
  )
  notifier(
    d, r.user_id, "statut", `Chambre ${cible} attribuée`,
    `${detail}. Montant annuel : ${total.toLocaleString("fr-FR")} FCFA, à régler depuis votre espace.`, "Statut dossier",
  )
  return { precedente: r.chambre ?? null }
}

const sexeDe = (r: Record<string, any>): string | null => (r.fiche ? (JSON.parse(r.fiche).sexe ?? null) : null)

/**
 * Choisit une chambre pour un dossier retenu : type demandé, cité demandée d'abord (une autre cité à défaut),
 * en complétant les chambres déjà entamées. Une chambre collective ne réunit que des occupants du même sexe.
 * Renvoie le numéro attribué, ou `null` si le dossier reste en liste d'attente.
 */
export function attribuerAuto(d: Db, numero: string): string | null {
  const r = getDossierRow(d, numero)
  if (r.statut !== "Retenu" || r.chambre) return null
  const sexe = sexeDe(r)
  const candidates = d.all<{ numero: string; capacite: number; occ: number }>(
    `SELECT c.numero, c.capacite, (SELECT COUNT(*) FROM dossiers x WHERE x.chambre = c.numero) AS occ
     FROM chambres c JOIN batiments b ON b.code = c.batiment
     WHERE c.maintenance = 0 AND b.type = ?
     ORDER BY (b.cite = ?) DESC, occ DESC, c.numero`,
    r.type_chambre, r.cite,
  )
  const choisie = candidates.find(
    (c) => c.occ < c.capacite && d.all("SELECT fiche FROM dossiers WHERE chambre = ?", c.numero).every((o) => !!sexe && sexeDe(o) === sexe),
  )
  if (!choisie) {
    addEvent(d, numero, "Liste d'attente", `Aucune chambre ${r.type_chambre === "Commune" ? "collective" : "individuelle"} n'est libre pour le moment : une chambre vous sera attribuée dès qu'une place se libère.`, "alerte")
    return null
  }
  attribuerChambre(d, numero, choisie.numero, "attribution automatique")
  d.run(
    "INSERT INTO audit_log (acteur, action, detail) VALUES ('Système', 'Chambre attribuée automatiquement', ?)",
    `${numero} → ${choisie.numero}`,
  )
  return choisie.numero
}

// ── Notifications ───────────────────────────────────────────

/**
 * Dépose un message dans la boîte de l'étudiant et l'envoie par SMS/email,
 * sauf si le déclencheur automatique correspondant est désactivé.
 */
export function notifier(d: Db, userId: number | null, declencheur: string | null, titre: string, message: string, type: string) {
  if (!userId) return
  if (declencheur) {
    const t = d.get<{ actif: number; canal: string }>("SELECT actif, canal FROM notif_triggers WHERE cle = ?", declencheur)
    if (t && !t.actif) return
  }
  d.run("INSERT INTO inbox (user_id, titre, message, type) VALUES (?, ?, ?, ?)", userId, titre, message, type)
  // L'option « Notifications SMS » ajoute l'envoi externe ; la boîte étudiant reste toujours alimentée.
  if (!getSetting<Parametres["options"]>(d, "options").notificationsSms) return
  const u = d.get("SELECT telephone, email FROM users WHERE id = ?", userId)
  if (u) sendMessage({ canal: "SMS + Email", telephone: u.telephone, email: u.email, sujet: titre, message })
}

// ── Chambres ────────────────────────────────────────────────

/** Registre des chambres ; `batiment` restreint la lecture à un seul bâtiment (concierge). */
export function listChambres(d: Db, batiment: string | null = null): ChambreItem[] {
  const occupants = d.all(
    `SELECT x.numero, x.nom, x.prenom, x.matricule, x.telephone, x.chambre, ${photoSql("x.numero")} AS photo_id,
       x.total <= (SELECT COALESCE(SUM(montant), 0) FROM paiements p WHERE p.dossier = x.numero AND p.statut = 'Confirmé') AS a_jour
     FROM dossiers x WHERE x.chambre IS NOT NULL`,
  )
  return d
    .all(
      "SELECT c.*, b.cite, b.type FROM chambres c JOIN batiments b ON b.code = c.batiment WHERE (? IS NULL OR c.batiment = ?) ORDER BY c.numero",
      batiment, batiment,
    )
    .map((c) => {
      const occ = occupants.filter((o) => o.chambre === c.numero)
      return {
        numero: c.numero,
        cite: c.cite,
        batiment: c.batiment,
        bloc: c.bloc,
        type: c.type,
        capacite: c.capacite,
        occupee: occ.length,
        statut: c.maintenance ? "Maintenance" : occ.length >= c.capacite ? "Complète" : "Disponible",
        occupants: occ.map((o) => ({
          nom: `${o.prenom} ${o.nom}`.trim(), dossier: o.numero, matricule: o.matricule,
          telephone: o.telephone ?? undefined, aJour: !!o.a_jour, photoId: o.photo_id ?? undefined,
        })),
      }
    })
}

export function listBatiments(d: Db, batiment: string | null = null): BatimentItem[] {
  return d
    .all(
      `SELECT b.*,
        (SELECT COALESCE(SUM(capacite), 0) FROM chambres c WHERE c.batiment = b.code AND c.maintenance = 0) AS total,
        (SELECT COUNT(*) FROM dossiers x JOIN chambres c ON c.numero = x.chambre WHERE c.batiment = b.code) AS occupe
       FROM batiments b WHERE (? IS NULL OR b.code = ?) ORDER BY b.cite, b.code`,
      batiment, batiment,
    )
    .map((b) => ({ code: b.code, nom: b.nom, cite: b.cite, niveaux: b.niveaux, type: b.type, concierge: b.concierge, total: b.total, occupe: b.occupe }))
}

/** Aligne le nom affiché au registre sur le compte concierge actif du bâtiment. */
export function syncConcierge(d: Db, code: string | null | undefined) {
  if (!code) return
  const u = d.get("SELECT prenom, nom FROM users WHERE role = 'CONCIERGE' AND batiment = ? AND actif = 1", code)
  d.run("UPDATE batiments SET concierge = ? WHERE code = ?", u ? `${u.prenom} ${u.nom}`.trim() : "Poste vacant", code)
}

// ── Paiements ───────────────────────────────────────────────

export function toTransaction(r: Record<string, any>): TransactionRecord {
  return {
    id: `txn-${r.id}`,
    ref: r.ref,
    nom: `${r.prenom} ${r.nom}`.trim(),
    matricule: r.matricule,
    initiales: initiales(r.prenom, r.nom),
    photoId: r.photo_id ?? undefined,
    moyen: moyenLabels[r.moyen] ?? r.moyen,
    moyenId: r.moyen,
    telephone: r.telephone ?? undefined,
    montant: r.montant,
    date: fmtDate(r.created_at),
    heure: fmtHeure(r.created_at),
    statut: r.statut,
    motif: r.motif,
    chambre: r.chambre ?? undefined,
    recuNumero: r.recu,
    codeValidation: r.code,
  }
}

export const TXN_SELECT = `SELECT p.*, d.nom, d.prenom, d.matricule, d.chambre, d.user_id, ${photoSql("p.dossier")} AS photo_id
  FROM paiements p JOIN dossiers d ON d.numero = p.dossier`
