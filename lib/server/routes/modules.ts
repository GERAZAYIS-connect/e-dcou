// Commission, renouvellements, notifications, activités, maintenance, archives, paramètres.

import crypto from "node:crypto"
import {
  audit, exiger, fail, fmtDate, fmtHeure, formulaire, hashPassword, initiales, int, oneOf, optStr, perimetre, route, str, type Ctx,
} from "../http"
import {
  addEvent, changerStatut, getDossierRow, getParametres, getSetting, listBatiments, listChambres, notifier, payeDe,
  photoDe, photoSql, setSetting, syncConcierge, toTransaction, TXN_SELECT,
} from "../domain"
import { enregistrerFichier, TAILLE_FORMULAIRE_FICHIER } from "./core"
import { enregistrerDocument, signatureValide, type DocumentSigne } from "../signature"
import { journaliserAcces } from "../acces"
import { sendMessage, simulationPaiementAutorisee } from "../providers"
import { anneeCampagne } from "../seed"
import { calculateDynamicScore } from "../../scoring"
import {
  ACCES, ARCHIVE_CATEGORIES, categoriesArchives, ELEMENTS_ETAT_DES_LIEUX, INSTRUCTION, STAFF_ROLES,
  type ActiviteItem, type ArchiveItem, type CommissionCritereItem, type CommissionState, type DashboardData,
  type EquipeMembre, type EtatDesLieuxItem, type EtatElement, type EtatsDesLieuxData,
  type InfraData, type NotificationsData, type Parametres, type PvDonnees, type RenouvellementItem,
  type RenouvellementsData,
} from "../../types"

const DELIBERATION = ACCES.commission
const QUORUM = 3
const EDL_ROLES = [...ACCES.etatsLieux, "ETUDIANT" as const]

/** Les activités et les signalements sont réservés aux étudiants qui ont une chambre, comme le paiement. */
const estResident = (c: Ctx) => !!c.db.get("SELECT 1 FROM dossiers WHERE user_id = ? AND chambre IS NOT NULL", c.user.id)
const RESERVE = "Cette rubrique s'ouvre une fois qu'une chambre vous a été attribuée."

/** Nom du bâtiment du concierge connecté (« Bâtiment A »), `null` pour les rôles qui voient tout le parc. */
function batimentNom(c: Ctx): string | null {
  const code = perimetre(c)
  return code ? `Bâtiment ${code}` : null
}

// ── Commission ──────────────────────────────────────────────

function criteres(c: Ctx): CommissionCritereItem[] {
  return c.db
    .all("SELECT * FROM commission_criteres ORDER BY id")
    .map((x) => ({ id: String(x.id), cle: x.cle, critere: x.critere, poids: x.poids, actif: !!x.actif, description: x.description ?? undefined }))
}

const COMMISSION_MEMBRES = `SELECT cm.*, CASE WHEN u.actif = 1 AND u.role IN ('ADMIN', 'COMMISSION') THEN 1 ELSE 0 END AS habilite
  FROM commission_membres cm LEFT JOIN users u ON u.id = cm.user_id`

function donneesSession(c: Ctx, sessionId: string) {
  const membres = c.db.all(`${COMMISSION_MEMBRES} ORDER BY cm.id`)
  const presents = membres.filter((m) => m.presence === "Présent" && m.habilite).length
  const votes = c.db.all("SELECT * FROM votes WHERE session = ? ORDER BY id", sessionId)
  const dossiersVotes = new Set(votes.map((v) => v.dossier))
  return { membres, presents, votes, dossiersVotes }
}

function commissionState(c: Ctx): CommissionState {
  const d = c.db
  const activeSessionId = getSetting<string>(d, "activeSession")
  const { membres, presents, votes, dossiersVotes } = donneesSession(c, activeSessionId)
  const dossiers = d.all("SELECT * FROM dossiers WHERE commission_statut IS NOT NULL ORDER BY score DESC, numero")
  const compte = (s: string) => dossiers.filter((x) => dossiersVotes.has(x.numero) && x.commission_statut === s).length

  return {
    activeSessionId,
    sessions: d.all("SELECT * FROM commission_sessions ORDER BY id").map((s) => {
      // La session active reflète l'état réel ; les autres affichent leur bilan figé à la clôture.
      const live = s.id === activeSessionId && s.statut === "En cours"
      const retenus = live ? compte("Retenu") : s.retenus
      const refuses = live ? compte("Refusé") : s.refuses
      const p = live ? presents : s.presents
      return {
        id: s.id, titre: s.titre, date: fmtDate(s.date), heure: s.heure, statut: s.statut,
        dossiersPrevus: live ? dossiers.filter((x) => x.statut === "En examen" || dossiersVotes.has(x.numero)).length : s.dossiers_prevus,
        dossiersTraites: live ? retenus + refuses : s.dossiers_traites,
        retenus, refuses, membresPresents: p, membresTotaux: membres.length, quorum: p >= QUORUM,
      }
    }),
    dossiers: dossiers.map((x) => ({
      numero: x.numero,
      nom: `${x.prenom} ${x.nom}`.trim(),
      matricule: x.matricule,
      initiales: initiales(x.prenom, x.nom),
      photoId: photoDe(d, x.numero),
      faculte: x.faculte ?? "—",
      niveau: x.niveau ?? undefined,
      boursier: !!x.boursier,
      distance: x.ville ? `${x.ville} (${x.distance_km} km)` : "Non renseignée",
      distanceKm: x.distance_km,
      handicap: !!x.handicap,
      situationSociale: x.handicap ? "Situation de handicap déclarée" : x.boursier ? "Boursier" : "Étudiant régulier",
      note: x.score,
      statut: x.commission_statut,
      chambreProposee: x.chambre ?? undefined,
      votes: votes
        .filter((v) => v.dossier === x.numero)
        .map((v) => ({
          id: String(v.id), membreNom: v.membre, membreRole: v.membre_role, decision: v.decision, note: v.note,
          commentaire: v.commentaire ?? "", date: fmtDate(v.created_at), heure: fmtHeure(v.created_at),
        })),
    })),
    membres: membres.map((m) => ({
      id: String(m.id), nom: m.nom, role: m.role, initiales: m.initiales, presence: m.presence,
      signatureElectronique: m.signature ?? undefined, estMoi: m.user_id === c.user.id,
    })),
    criteres: criteres(c),
    auditLogs: d
      .all("SELECT * FROM audit_log WHERE session = ? ORDER BY created_at DESC, id DESC LIMIT 100", activeSessionId)
      .map((a) => ({ id: String(a.id), date: fmtDate(a.created_at), heure: fmtHeure(a.created_at), acteur: a.acteur, action: a.action, detail: a.detail, session: a.session })),
  }
}

route("GET", "/commission", DELIBERATION, commissionState)

const clePvPrive = (sessionId: string) => `commission-pv-prive:${sessionId}`
const empreintePv = (payload: string) => crypto.createHash("sha256").update(payload).digest("hex")

/** Le procès-verbal nominatif est figé au moment de la clôture, dans la même transaction. */
function figerPV(c: Ctx, session: Record<string, any>) {
  const { membres, presents, votes } = donneesSession(c, session.id)
  const dossiers = c.db.all(
    `SELECT d.numero, d.nom, d.prenom, d.matricule, d.faculte, d.score, d.commission_statut, d.chambre
     FROM dossiers d WHERE EXISTS (SELECT 1 FROM votes v WHERE v.session = ? AND v.dossier = d.numero)
     ORDER BY d.score DESC, d.numero`,
    session.id,
  )
    .map((x) => ({
      numero: x.numero,
      nom: `${x.prenom} ${x.nom}`.trim(),
      matricule: x.matricule,
      faculte: x.faculte ?? "—",
      score: x.score,
      statut: x.commission_statut ?? "Sans décision",
      chambre: x.chambre ?? null,
      votes: votes
        .filter((v) => v.dossier === x.numero)
        .map((v) => ({ membre: v.membre, role: v.membre_role, decision: v.decision, note: v.note, commentaire: v.commentaire ?? "" })),
    }))
  const donnees: PvDonnees = {
    type: "PV",
    session: {
      id: session.id, titre: session.titre, date: session.date, heure: session.heure, statut: "Clôturée",
      quorum: presents >= QUORUM, membresPresents: presents, membresTotaux: membres.length,
    },
    membres: membres.map((m) => ({ nom: m.nom, role: m.role, presence: m.presence })),
    dossiers,
  }
  const payload = JSON.stringify(donnees)
  const code = `PV2-${crypto.randomBytes(16).toString("hex").toUpperCase()}`
  setSetting(c.db, clePvPrive(session.id), donnees)
  // Le registre vérifiable publiquement ne contient pas les noms ni les votes.
  enregistrerDocument(c.db, {
    code, type: "PV", reference: session.id,
    payload: JSON.stringify({ type: "PV", session: donnees.session, membres: [], dossiers: [], empreinte: empreintePv(payload) }),
  })
}

route("GET", "/commission/pv", DELIBERATION, (c) => {
  const d = c.db
  const demande = c.url.searchParams.get("session")
  const sessionId = demande === null ? getSetting<string>(d, "activeSession") : str(demande, "Session", 60)
  const session = d.get("SELECT statut FROM commission_sessions WHERE id = ?", sessionId)
  if (!session) fail(404, "Session de commission introuvable.")
  if (session.statut !== "Clôturée") fail(409, "Le procès-verbal n'est disponible qu'après la clôture de la session.")
  const doc = d.get<DocumentSigne>(
    "SELECT * FROM documents_signes WHERE type = 'PV' AND reference = ? AND substr(code, 1, 4) = 'PV2-'",
    sessionId,
  )
  const prive = d.get<{ value: string }>("SELECT value FROM settings WHERE key = ?", clePvPrive(sessionId))
  let signe = doc
  let payload = prive?.value
  if (!doc) {
    // Les PV signés avant la séparation public/privé restent accessibles ici aux seuls rôles habilités.
    signe = d.get<DocumentSigne>(
      "SELECT * FROM documents_signes WHERE type = 'PV' AND reference = ? ORDER BY created_at DESC LIMIT 1", sessionId,
    )
    payload = signe?.payload
  }
  if (!signe || !payload || !signatureValide(d, signe.payload, signe.signature)
    || (doc && JSON.parse(doc.payload).empreinte !== empreintePv(payload)))
    fail(409, "Aucun procès-verbal figé et valide n'est disponible pour cette session.")
  const donnees = JSON.parse(payload) as PvDonnees
  if (donnees.type !== "PV" || donnees.session?.id !== sessionId || donnees.session.statut !== "Clôturée")
    fail(409, "Le procès-verbal ne correspond pas à une session clôturée.")
  journaliserAcces(c, "lecture", "procès-verbal de commission", sessionId)
  return {
    code: signe.code, signature: signe.signature, created_at: signe.created_at, donnees,
    verificationUrl: `${c.url.origin}/verification?code=${encodeURIComponent(signe.code)}`,
  }
})

route("POST", "/commission/votes", DELIBERATION, (c) => {
  const d = c.db
  const numero = str(c.body.dossier, "Dossier")
  const decision = oneOf(c.body.decision, ["Retenu", "Refusé"] as const, "Décision")
  const note = int(c.body.note, "Note", 1, 5)

  d.tx(() => {
    const sessionId = getSetting<string>(d, "activeSession")
    const session = d.get("SELECT * FROM commission_sessions WHERE id = ?", sessionId)
    if (session?.statut !== "En cours") fail(409, "La session active n'est pas en cours : les votes sont fermés.")

    const { membres, presents } = donneesSession(c, sessionId)
    const membre = membres.find((m) => m.user_id === c.user.id && m.habilite)
    if (!membre) fail(403, "Votre compte n'est rattaché à aucun membre de la commission.")
    if (c.body.membreNom !== undefined && c.body.membreNom !== membre.nom)
      fail(403, "Vous ne pouvez voter qu'en votre nom.")
    if (membre.presence !== "Présent") fail(409, `${membre.nom} n'a pas émargé : son vote ne peut pas être enregistré.`)
    if (presents < QUORUM) fail(409, `Quorum non atteint (${presents}/${QUORUM} membres présents).`)

    const dossier = getDossierRow(d, numero)
    if (dossier.statut !== "En examen" || !dossier.commission_statut)
      fail(409, "Seul un dossier transmis et en examen peut être délibéré.")
    d.run(
      `INSERT INTO votes (dossier, session, membre, membre_role, decision, note, commentaire) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(dossier, membre) DO UPDATE SET decision = excluded.decision, note = excluded.note,
         commentaire = excluded.commentaire, session = excluded.session, created_at = datetime('now')`,
      numero, sessionId, membre.nom, membre.role, decision, note, optStr(c.body.commentaire, 500),
    )
    audit(c, "Vote électronique", `Dossier ${numero} · ${decision}, note ${note}/5`, sessionId)

    // Décision collégiale : majorité absolue des membres présents et rattachés à un compte.
    const voix = (decision: "Retenu" | "Refusé") =>
      d.get<{ n: number }>(
        `SELECT COUNT(*) AS n FROM votes v
         WHERE v.dossier = ? AND v.session = ? AND v.decision = ? AND EXISTS (
           SELECT 1 FROM commission_membres cm JOIN users u ON u.id = cm.user_id
           WHERE cm.nom = v.membre AND cm.presence = 'Présent' AND u.actif = 1 AND u.role IN ('ADMIN', 'COMMISSION')
         )`,
        numero, sessionId, decision,
      )!.n
    const pour = voix("Retenu")
    const contre = voix("Refusé")
    const majorite = Math.floor(presents / 2) + 1
    if (pour >= majorite || contre >= majorite) {
      const issue = pour >= majorite ? "Retenu" : "Refusé"
      changerStatut(d, numero, issue, `Décision de la commission : ${pour} voix pour, ${contre} contre (${session.titre})`)
      audit(c, `Dossier ${issue.toLowerCase()} par la commission`, `${numero} — ${pour} pour / ${contre} contre`, sessionId)
    } else {
      d.run("UPDATE dossiers SET commission_statut = 'En délibération' WHERE numero = ?", numero)
    }
  })
  return commissionState(c)
})

route("PATCH", "/commission/membres/:id", DELIBERATION, (c) => {
  const id = int(c.params.id, "Membre", 1, Number.MAX_SAFE_INTEGER)
  const presence = oneOf(c.body.presence, ["Présent", "Absent", "En retard"] as const, "Présence")
  c.db.tx(() => {
    const m = c.db.get(`${COMMISSION_MEMBRES} WHERE cm.id = ?`, id)
    if (!m) fail(404, "Membre introuvable.")
    const moi = m.user_id === c.user.id
    if (!moi && c.user.role !== "ADMIN") fail(403, "Vous ne pouvez modifier que votre propre présence.")
    const sessionId = getSetting<string>(c.db, "activeSession")
    if (c.db.get("SELECT statut FROM commission_sessions WHERE id = ?", sessionId)?.statut !== "En cours")
      fail(409, "L'émargement est réservé à la session active en cours.")
    const signature = presence !== "Présent" ? null : m.signature ??
      (moi ? `SIG-${m.initiales}-${crypto.randomBytes(3).toString("hex").toUpperCase()}` : null)
    if (m.presence === presence && m.signature === signature) return
    c.db.run("UPDATE commission_membres SET presence = ?, signature = ? WHERE id = ?", presence, signature, id)
    audit(c, moi ? "Émargement personnel" : "Présence consignée par l'administration", `${m.nom} : ${presence}`, sessionId)
  })
  return commissionState(c)
})

route("PUT", "/commission/criteres", ["ADMIN"], (c) => {
  const liste: unknown[] = Array.isArray(c.body.criteres) ? c.body.criteres : fail(400, "Liste de critères attendue.")
  c.db.tx(() => {
    for (const x of liste as Record<string, unknown>[])
      c.db.run("UPDATE commission_criteres SET poids = ?, actif = ? WHERE id = ?", int(x.poids, "Poids", 0, 100), x.actif ? 1 : 0, Number(x.id))
    const nouveaux = criteres(c)
    if (!nouveaux.some((x) => x.actif && x.poids > 0)) fail(400, "Au moins un critère doit rester actif.")
    for (const d of c.db.all("SELECT numero, boursier, distance_km, handicap, niveau FROM dossiers"))
      c.db.run(
        "UPDATE dossiers SET score = ? WHERE numero = ?",
        calculateDynamicScore({ boursier: !!d.boursier, distanceKm: d.distance_km, handicap: !!d.handicap, niveau: d.niveau }, nouveaux), d.numero,
      )
    audit(c, "Critères modifiés", nouveaux.filter((x) => x.actif).map((x) => `${x.critere} ${x.poids}%`).join(", "), getSetting<string>(c.db, "activeSession"))
  })
  return commissionState(c)
})

route("PATCH", "/commission/sessions/:id", ["ADMIN"], (c) => {
  const statut = c.body.statut === undefined ? undefined
    : oneOf(c.body.statut, ["Programmée", "En cours", "Clôturée", "Annulée"] as const, "Statut")
  c.db.tx(() => {
    const s = c.db.get("SELECT * FROM commission_sessions WHERE id = ?", c.params.id)
    if (!s) fail(404, "Session introuvable.")
    const active = getSetting<string>(c.db, "activeSession")
    if (c.body.active === true && active !== s.id) {
      if (c.db.get("SELECT statut FROM commission_sessions WHERE id = ?", active)?.statut === "En cours")
        fail(409, "Clôturez ou annulez la session en cours avant de changer de session active.")
      setSetting(c.db, "activeSession", s.id)
      audit(c, "Session active changée", s.titre, s.id)
    }
    if (!statut || statut === s.statut) return
    const autorise = s.statut === "Programmée" ? statut === "En cours" || statut === "Annulée"
      : s.statut === "En cours" && (statut === "Clôturée" || statut === "Annulée")
    if (!autorise) fail(409, "Ce changement de statut de session n'est pas autorisé.")
    if ((statut === "En cours" || statut === "Clôturée") && active !== s.id && c.body.active !== true)
      fail(409, "Seule la session active peut être ouverte ou clôturée.")
    if (statut === "En cours") {
      c.db.run("UPDATE commission_membres SET presence = 'Absent', signature = NULL")
    }
    if (statut === "Clôturée") {
      const { presents } = donneesSession(c, s.id)
      const bilan = c.db.get(
        `WITH votes_session AS (SELECT DISTINCT dossier FROM votes WHERE session = ?)
         SELECT COUNT(*) AS prevus,
           COUNT(CASE WHEN v.dossier IS NOT NULL AND d.commission_statut = 'Retenu' THEN 1 END) AS retenus,
           COUNT(CASE WHEN v.dossier IS NOT NULL AND d.commission_statut = 'Refusé' THEN 1 END) AS refuses
         FROM dossiers d LEFT JOIN votes_session v ON v.dossier = d.numero
         WHERE d.statut = 'En examen' OR v.dossier IS NOT NULL`,
        s.id,
      )!
      c.db.run(
        "UPDATE commission_sessions SET statut = ?, dossiers_prevus = ?, dossiers_traites = ?, retenus = ?, refuses = ?, presents = ? WHERE id = ?",
        statut, bilan.prevus, bilan.retenus + bilan.refuses, bilan.retenus, bilan.refuses, presents, s.id,
      )
      figerPV(c, s)
    } else c.db.run("UPDATE commission_sessions SET statut = ? WHERE id = ?", statut, s.id)
    audit(c, `Session ${statut.toLowerCase()}`, s.titre, s.id)
  })
  return commissionState(c)
})

// ── États des lieux ─────────────────────────────────────────

const EDL_SELECT = `SELECT e.*, d.nom, d.prenom, d.matricule, d.user_id, ch.batiment, b.cite,
    u.nom AS agent_nom, u.prenom AS agent_prenom, json_extract(contestation.value, '$.motif') AS contestation,
    json_extract(contestation.value, '$.date') AS contestation_date
  FROM etats_des_lieux e JOIN dossiers d ON d.numero = e.dossier
  LEFT JOIN chambres ch ON ch.numero = e.chambre LEFT JOIN batiments b ON b.code = ch.batiment
  LEFT JOIN users u ON u.id = e.effectue_par
  LEFT JOIN settings contestation ON contestation.key = 'edl-contestation:' || e.id`

function toEtatDesLieux(r: Record<string, any>): EtatDesLieuxItem {
  let elements: EtatElement[] = []
  try {
    elements = JSON.parse(r.elements)
  } catch {}
  return {
    id: String(r.id), dossier: r.dossier, etudiant: `${r.prenom} ${r.nom}`.trim(), matricule: r.matricule,
    chambre: r.chambre, batiment: r.batiment ?? "", cite: r.cite ?? "", type: r.type, statut: r.statut,
    elements, observations: r.contestation ? `${r.observations}\n\n[Contestation du ${r.contestation_date}] ${r.contestation}`.trim() : r.observations,
    compteurEau: r.compteur_eau ?? undefined,
    compteurElectricite: r.compteur_electricite ?? undefined, cautionRetention: r.caution_retention,
    effectuePar: [r.agent_prenom, r.agent_nom].filter(Boolean).join(" ") || undefined,
    signeEtudiantLe: r.signe_etudiant_le ?? undefined, signeAgentLe: r.signe_agent_le ?? undefined,
    createdAt: r.created_at,
  }
}

function etatsDesLieux(c: Ctx): EtatsDesLieuxData {
  const code = c.user.role === "CONCIERGE" ? perimetre(c) || fail(403, "Aucun bâtiment ne vous est affecté.") : null
  const items =
    c.user.role === "ETUDIANT"
      ? c.db.all(`${EDL_SELECT} WHERE d.user_id = ? ORDER BY e.created_at DESC, e.id DESC`, c.user.id)
      : code
        ? c.db.all(`${EDL_SELECT} WHERE ch.batiment = ? ORDER BY e.created_at DESC, e.id DESC`, code)
        : c.db.all(`${EDL_SELECT} ORDER BY e.created_at DESC, e.id DESC`)
  const candidats =
    c.user.role === "ETUDIANT"
      ? []
      : c.db
          .all(
            `SELECT d.numero, d.nom, d.prenom, d.matricule, d.chambre, ch.batiment
             FROM dossiers d JOIN chambres ch ON ch.numero = d.chambre
             WHERE d.chambre IS NOT NULL ${code ? "AND ch.batiment = ?" : ""}
             ORDER BY ch.batiment, d.chambre, d.nom`,
            ...(code ? [code] : []),
          )
          .map((r) => ({ numero: r.numero, etudiant: `${r.prenom} ${r.nom}`.trim(), matricule: r.matricule, chambre: r.chambre, batiment: r.batiment }))
  return { items: items.map(toEtatDesLieux), candidats }
}

route("GET", "/etats-des-lieux", EDL_ROLES, etatsDesLieux)

route("POST", "/etats-des-lieux", ACCES.etatsLieux, (c) => c.db.tx(() => {
  const dossier = str(c.body.dossier, "Dossier", 40)
  const type = oneOf(c.body.type, ["Entrée", "Sortie"] as const, "Type")
  const lignes = c.body.elements
  if (!Array.isArray(lignes) || lignes.length < 1 || lignes.length > ELEMENTS_ETAT_DES_LIEUX.length)
    fail(400, "La liste des éléments à contrôler est invalide.")
  const elements: EtatElement[] = lignes.map((x: any) => {
    const cle = str(x?.cle, "Élément", 40)
    return {
      cle,
      label: optStr(x?.label, 80) ?? ELEMENTS_ETAT_DES_LIEUX.find((e) => e.cle === cle)?.label ?? cle,
      etat: oneOf(x?.etat, ["Bon", "Usé", "Endommagé", "Manquant"] as const, "État"),
      commentaire: optStr(x?.commentaire, 300) ?? undefined,
    }
  })
  const d = c.db.get("SELECT d.numero, d.chambre, ch.batiment FROM dossiers d LEFT JOIN chambres ch ON ch.numero = d.chambre WHERE d.numero = ?", dossier)
  if (!d?.chambre) fail(404, "Ce dossier n'a pas de chambre attribuée.")
  if (c.user.role === "CONCIERGE" && d.batiment !== perimetre(c)) fail(403, "Cette chambre n'est pas dans votre bâtiment.")
  if (type === "Sortie" && !c.db.get("SELECT 1 FROM etats_des_lieux WHERE dossier = ? AND type = 'Entrée'", dossier))
    fail(409, "L'état des lieux d'entrée doit exister avant celui de sortie.")
  const exist = c.db.get("SELECT * FROM etats_des_lieux WHERE dossier = ? AND type = ?", dossier, type)
  if (exist && c.user.role === "CONCIERGE" && !c.db.get("SELECT 1 FROM chambres WHERE numero = ? AND batiment = ?", exist.chambre, perimetre(c)))
    fail(403, "Cet état des lieux ne concerne pas votre bâtiment.")
  if (exist && (exist.signe_etudiant_le || exist.signe_agent_le))
    fail(409, "Cet état des lieux est déjà signé : enregistrez une contestation au lieu de le modifier.")
  if (exist?.statut === "Contesté") fail(409, "Cet état des lieux nécessite un traitement de la contestation.")

  const observations = optStr(c.body.observations, 2000) ?? ""
  const eau = optStr(c.body.compteurEau, 40)
  const elec = optStr(c.body.compteurElectricite, 40)
  const caution = type === "Sortie" ? int(c.body.cautionRetention ?? 0, "Retenue sur caution", 0, 1_000_000) : 0
  const donnees = [JSON.stringify(elements), observations, eau, elec, caution, c.user.id]
  let id = exist?.id
  if (id) {
    c.db.run(
      "UPDATE etats_des_lieux SET elements = ?, observations = ?, compteur_eau = ?, compteur_electricite = ?, caution_retention = ?, effectue_par = ?, statut = 'En attente de signature', updated_at = datetime('now') WHERE id = ?",
      ...donnees, id,
    )
  } else {
    const res = c.db.run(
      "INSERT INTO etats_des_lieux (elements, observations, compteur_eau, compteur_electricite, caution_retention, effectue_par, dossier, chambre, type, statut) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'En attente de signature')",
      ...donnees, dossier, d.chambre, type,
    )
    id = Number(res.lastInsertRowid)
  }
  audit(c, `État des lieux ${type.toLowerCase()} enregistré`, `Dossier ${dossier} · chambre ${d.chambre}`)
  return toEtatDesLieux(c.db.get(`${EDL_SELECT} WHERE e.id = ?`, id)!)
}))

route("PATCH", "/etats-des-lieux/:id", EDL_ROLES, (c) => c.db.tx(() => {
  const id = int(c.params.id, "État des lieux", 1, Number.MAX_SAFE_INTEGER)
  const row = c.db.get(
    "SELECT e.*, d.user_id, ch.batiment FROM etats_des_lieux e JOIN dossiers d ON d.numero = e.dossier LEFT JOIN chambres ch ON ch.numero = e.chambre WHERE e.id = ?",
    id,
  )
  if (!row) fail(404, "État des lieux introuvable.")
  const action = oneOf(c.body.action, ["signer", "contester"] as const, "Action")
  const etudiant = c.user.role === "ETUDIANT"
  if (etudiant && row.user_id !== c.user.id) fail(403, "Cet état des lieux ne vous appartient pas.")
  if (c.user.role === "CONCIERGE" && row.batiment !== perimetre(c)) fail(403, "Cette chambre n'est pas dans votre bâtiment.")
  if (action === "contester" && !etudiant) fail(403, "Seul l'étudiant concerné peut contester.")
  if (row.statut === "Brouillon") fail(409, "L'état des lieux doit d'abord être complété.")

  if (action === "contester") {
    if (row.signe_etudiant_le || row.statut === "Contesté") fail(409, "Cet état des lieux a déjà été signé par l'étudiant ou contesté.")
    const motif = str(c.body.motif, "Motif", 1000)
    setSetting(c.db, `edl-contestation:${id}`, { date: new Date().toISOString().slice(0, 10), motif })
    c.db.run("UPDATE etats_des_lieux SET statut = 'Contesté', updated_at = datetime('now') WHERE id = ?", id)
    audit(c, "État des lieux contesté", `Dossier ${row.dossier} · ${row.type}`)
  } else {
    if (row.statut === "Contesté") fail(409, "Un état des lieux contesté ne peut pas être signé.")
    if (etudiant ? row.signe_etudiant_le : row.signe_agent_le) return toEtatDesLieux(c.db.get(`${EDL_SELECT} WHERE e.id = ?`, id)!)
    const colonne = etudiant ? "signe_etudiant_le" : "signe_agent_le"
    const statut = (etudiant ? row.signe_agent_le : row.signe_etudiant_le) ? "Signé" : "En attente de signature"
    c.db.run(
      `UPDATE etats_des_lieux SET ${colonne} = datetime('now'), statut = ?, updated_at = datetime('now') WHERE id = ?`,
      statut, id,
    )
    audit(c, etudiant ? "État des lieux signé par l'étudiant" : "État des lieux contresigné par l'agent", `Dossier ${row.dossier} · ${row.type}`)
  }
  return toEtatDesLieux(c.db.get(`${EDL_SELECT} WHERE e.id = ?`, id)!)
}))

// ── Renouvellements ─────────────────────────────────────────

const RNV_SELECT = `SELECT r.*, d.nom, d.prenom, d.matricule, d.chambre, d.total, d.user_id, d.cite AS cite_demande, ${photoSql("r.dossier")} AS photo_id,
    (SELECT b.cite FROM chambres c JOIN batiments b ON b.code = c.batiment WHERE c.numero = d.chambre) AS cite
  FROM renouvellements r JOIN dossiers d ON d.numero = r.dossier`

function toRenouvellement(c: Ctx, r: Record<string, any>): RenouvellementItem {
  return {
    numero: r.numero,
    nom: `${r.prenom} ${r.nom}`.trim(),
    matricule: r.matricule,
    initiales: initiales(r.prenom, r.nom),
    photoId: r.photo_id ?? undefined,
    chambre: r.chambre ?? "—",
    cite: r.cite ?? r.cite_demande,
    statut: r.statut,
    dateReponse: fmtDate(r.date_reponse),
    detteLoyer: payeDe(c.db, r.dossier) < r.total,
    reinscrit: !!r.reinscrit,
    relances: r.relances,
  }
}

route("GET", "/renouvellements", "auth", (c) => {
  if (c.staff) exiger(c, ACCES.renouvellements)
  const y = anneeCampagne()
  const out: RenouvellementsData = {
    periode: `${y + 1} – ${y + 2}`,
    dateLimite: fmtDate(getParametres(c.db).campagne.echeancePaiement),
    items: [],
    mien: null,
  }
  if (c.staff) out.items = c.db.all(`${RNV_SELECT} ORDER BY r.numero`).map((r) => toRenouvellement(c, r))
  else {
    const r = c.db.get(`${RNV_SELECT} WHERE d.user_id = ? AND r.statut <> 'Libéré' ORDER BY r.numero DESC LIMIT 1`, c.user.id)
    if (r) {
      const item = toRenouvellement(c, r)
      out.mien = { ...item, eligible: !item.detteLoyer, soldeRestant: r.total - payeDe(c.db, r.dossier) }
    }
  }
  return out
})

route("POST", "/renouvellements", ["ETUDIANT"], (c) => {
  const r = c.db.get(`${RNV_SELECT} WHERE d.user_id = ? AND d.chambre IS NOT NULL`, c.user.id)
  if (!r) fail(409, "Le renouvellement est réservé aux résidents disposant d'une chambre.")
  if (r.statut !== "Non répondu") fail(409, "Votre réponse a déjà été enregistrée.")
  if (!c.body.reinscrit) fail(400, "La réinscription à l'université doit être confirmée.")
  const inchangee = c.body.chambreInchangee === true
  const dette = payeDe(c.db, r.dossier) < r.total
  // Validation automatique uniquement pour un résident à jour qui garde sa chambre.
  const statut = !dette && inchangee ? "Validé" : "En attente"
  c.db.run("UPDATE renouvellements SET statut = ?, reinscrit = 1, chambre_inchangee = ?, date_reponse = datetime('now') WHERE numero = ?", statut, inchangee ? 1 : 0, r.numero)
  addEvent(
    c.db, r.dossier, "Demande de renouvellement",
    statut === "Validé" ? `Chambre ${r.chambre} conservée — validation automatique` : dette ? "En attente : solde de loyer à régulariser" : "En attente : changement de chambre demandé",
    "examen",
  )
  notifier(c.db, c.user.id, "renouvellement", `Renouvellement : ${statut}`, statut === "Validé" ? `Votre chambre ${r.chambre} est reconduite.` : "Votre demande sera examinée par la DCOU.", "Renouvellement")
  return { statut }
})

route("PATCH", "/renouvellements/:numero", INSTRUCTION, (c) => {
  const r = c.db.get(`${RNV_SELECT} WHERE r.numero = ?`, c.params.numero)
  if (!r) fail(404, "Renouvellement introuvable.")
  const statut = oneOf(c.body.statut, ["Validé", "Refusé", "Libéré"] as const, "Statut")
  c.db.tx(() => {
    c.db.run("UPDATE renouvellements SET statut = ?, date_reponse = COALESCE(date_reponse, datetime('now')) WHERE numero = ?", statut, r.numero)
    if (statut === "Libéré" && r.chambre) {
      c.db.run("UPDATE dossiers SET chambre = NULL, statut = 'Retenu' WHERE numero = ?", r.dossier)
      addEvent(c.db, r.dossier, `Chambre ${r.chambre} libérée`, "Non-renouvellement", "attribution")
    }
    notifier(c.db, r.user_id, "renouvellement", `Renouvellement : ${statut}`, statut === "Libéré" ? `La chambre ${r.chambre} doit être libérée.` : `Décision de la DCOU concernant la chambre ${r.chambre}.`, "Renouvellement")
    audit(c, `Renouvellement ${statut.toLowerCase()}`, `${r.numero} — ${r.prenom} ${r.nom}`)
  })
})

route("POST", "/renouvellements/relance", INSTRUCTION, (c) => {
  const cibles = c.db.all(`${RNV_SELECT} WHERE r.statut = 'Non répondu'`)
  const limite = fmtDate(getParametres(c.db).campagne.echeancePaiement)
  c.db.tx(() => {
    for (const r of cibles) {
      c.db.run("UPDATE renouvellements SET relances = relances + 1 WHERE numero = ?", r.numero)
      notifier(c.db, r.user_id, "renouvellement", "Rappel : renouvellement de votre chambre", `Confirmez votre souhait avant le ${limite}, faute de quoi la chambre ${r.chambre} sera remise à disposition.`, "Renouvellement")
    }
    if (cibles.length) audit(c, "Relance renouvellement", `${cibles.length} résident(s) relancé(s)`)
  })
  return { relances: cibles.length }
})

// ── Notifications ───────────────────────────────────────────

const CIBLES: Record<string, string> = {
  "Tous les étudiants": "SELECT id FROM users WHERE role = 'ETUDIANT' AND actif = 1",
  "Résidents (chambre attribuée)": "SELECT DISTINCT user_id AS id FROM dossiers WHERE chambre IS NOT NULL AND user_id IS NOT NULL",
  "Résidents avec solde restant": `SELECT DISTINCT d.user_id AS id FROM dossiers d WHERE d.chambre IS NOT NULL AND d.user_id IS NOT NULL
     AND d.total > (SELECT COALESCE(SUM(montant), 0) FROM paiements p WHERE p.dossier = d.numero AND p.statut = 'Confirmé')`,
  "Dossiers en cours d'instruction": "SELECT DISTINCT user_id AS id FROM dossiers WHERE statut IN ('Soumis', 'En examen') AND user_id IS NOT NULL",
}

route("GET", "/notifications", ACCES.notifications, (c) => {
  // Un concierge ne communique qu'avec les résidents de son bâtiment et ne voit que ces envois.
  const mien = batimentNom(c)
  const out: NotificationsData = {
    notifications: (mien
      ? c.db.all("SELECT * FROM notifications WHERE destinataires LIKE ? ORDER BY created_at DESC, id DESC", `Résidents — ${mien} (%`)
      : c.db.all("SELECT * FROM notifications ORDER BY created_at DESC, id DESC")
    ).map((n) => {
      const lus = c.db.get<{ t: number; l: number }>("SELECT COUNT(*) AS t, COALESCE(SUM(lu), 0) AS l FROM inbox WHERE notification_id = ?", n.id)!
      return {
        id: `NOTIF-${String(n.id).padStart(3, "0")}`, type: n.type, canal: n.canal, sujet: n.sujet, message: n.message ?? undefined,
        destinataires: n.destinataires, envoiDate: `${fmtDate(n.created_at)} · ${fmtHeure(n.created_at)}`,
        tauxLecture: n.taux_lecture ?? (lus.t ? Math.round((lus.l / lus.t) * 100) : 0), statut: "Envoyé",
      }
    }),
    triggers: mien ? [] : c.db.all("SELECT * FROM notif_triggers ORDER BY id").map((t) => ({ id: t.id, evenement: t.evenement, canal: t.canal, actif: !!t.actif })),
    cibles: mien ? [`Résidents — ${mien}`] : [...Object.keys(CIBLES), ...listBatiments(c.db).map((b) => `Résidents — ${b.nom}`)],
  }
  return out
})

route("POST", "/notifications", ACCES.notifications, (c) => {
  const cible = str(c.body.destinataires, "Destinataires")
  const mien = batimentNom(c)
  if (mien && cible !== `Résidents — ${mien}`) fail(403, "Vous ne pouvez écrire qu'aux résidents de votre bâtiment.")
  const canal = oneOf(c.body.canal, ["SMS", "Email", "SMS + Email"] as const, "Canal")
  const sujet = str(c.body.sujet, "Objet", 160)
  const message = str(c.body.message, "Message", 480)

  let ids: number[]
  if (CIBLES[cible]) ids = c.db.all<{ id: number }>(CIBLES[cible]).map((x) => x.id)
  else {
    const b = listBatiments(c.db).find((x) => cible === `Résidents — ${x.nom}`)
    if (!b) fail(400, "Groupe de destinataires inconnu.")
    ids = c.db
      .all<{ id: number }>("SELECT DISTINCT d.user_id AS id FROM dossiers d JOIN chambres ch ON ch.numero = d.chambre WHERE ch.batiment = ? AND d.user_id IS NOT NULL", b.code)
      .map((x) => x.id)
  }
  if (ids.length === 0) fail(409, "Aucun destinataire ne dispose d'un compte dans ce groupe.")

  c.db.tx(() => {
    const id = Number(
      c.db.run(
        "INSERT INTO notifications (type, canal, sujet, message, destinataires, auteur) VALUES ('Communication', ?, ?, ?, ?, ?)",
        canal, sujet, message, `${cible} (${ids.length})`, `${c.user.prenom} ${c.user.nom}`,
      ).lastInsertRowid,
    )
    for (const uid of ids) {
      c.db.run("INSERT INTO inbox (user_id, notification_id, titre, message, type) VALUES (?, ?, ?, ?, 'Communication')", uid, id, sujet, message)
      const u = c.db.get("SELECT telephone, email FROM users WHERE id = ?", uid)!
      sendMessage({ canal, telephone: canal !== "Email" ? u.telephone : null, email: canal !== "SMS" ? u.email : null, sujet, message })
    }
    audit(c, "Communication envoyée", `« ${sujet} » → ${cible} (${ids.length})`)
  })
  return { envoyes: ids.length }
})

route("PATCH", "/notifications/triggers/:id", INSTRUCTION, (c) => {
  if (c.db.run("UPDATE notif_triggers SET actif = ? WHERE id = ?", c.body.actif ? 1 : 0, Number(c.params.id)).changes === 0) fail(404, "Déclencheur introuvable.")
  audit(c, "Déclencheur modifié", `n° ${c.params.id} : ${c.body.actif ? "activé" : "désactivé"}`)
})

route("GET", "/inbox", "auth", (c) =>
  c.db
    .all("SELECT * FROM inbox WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50", c.user.id)
    .map((n) => ({ id: n.id, titre: n.titre, message: n.message, type: n.type, lu: !!n.lu, date: `${fmtDate(n.created_at)} · ${fmtHeure(n.created_at)}` })),
)

route("PATCH", "/inbox", "auth", (c) => {
  c.db.run("UPDATE inbox SET lu = 1 WHERE user_id = ?", c.user.id)
})

// ── Activités ───────────────────────────────────────────────

route("GET", "/activites", "auth", (c) => {
  if (c.staff) exiger(c, ACCES.activites)
  else if (!estResident(c)) return { activites: [], associations: [] }
  const aujourdhui = new Date().toISOString().slice(0, 10)
  // Concierge : la vie de son bâtiment et les événements ouverts à tous.
  const mien = batimentNom(c)
  const ici = (cite: string) => !mien || cite === mien || cite === "Tous bâtiments"
  const activites: ActiviteItem[] = c.db
    .all(
      `SELECT a.*, (SELECT COUNT(*) FROM inscriptions i WHERE i.activite = a.id) AS n,
        EXISTS (SELECT 1 FROM inscriptions i WHERE i.activite = a.id AND i.user_id = ?) AS moi
       FROM activites a ORDER BY (a.date < ?) ASC, a.date ASC`,
      c.user.id, aujourdhui,
    )
    .filter((a) => ici(a.cite))
    .map((a) => {
      const inscrits = a.inscrits_initiaux + a.n
      return {
        id: String(a.id), titre: a.titre, categorie: a.categorie, cite: a.cite, date: fmtDate(a.date), heure: a.heure,
        capacite: a.capacite, inscrits, description: a.description, inscrit: !!a.moi,
        statut: a.date < aujourdhui ? "Passé" : a.categorie === "Annonce" ? "Annonce" : inscrits >= a.capacite ? "Complet" : "Ouvert",
      }
    })
  return {
    activites,
    associations: c.db.all("SELECT * FROM associations ORDER BY nom").filter((a) => ici(a.cite)).map((a) => ({ nom: a.nom, cite: a.cite, membres: a.membres, president: a.president, actif: !!a.actif, description: a.description })),
  }
})

route("POST", "/activites", ACCES.activites, (c) => {
  const categorie = oneOf(c.body.categorie, ["Sportif", "Culturel", "Académique", "Associatif", "Annonce"] as const, "Catégorie")
  const date = str(c.body.date, "Date", 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(400, "Date invalide.")
  if (date < new Date().toISOString().slice(0, 10)) fail(400, "La date ne peut pas être dans le passé.")
  const heure = str(c.body.heure, "Heure", 5)
  if (!/^\d{2}:\d{2}$/.test(heure)) fail(400, "Heure invalide.")
  const titre = str(c.body.titre, "Titre", 160)
  c.db.run(
    "INSERT INTO activites (titre, categorie, cite, date, heure, capacite, description) VALUES (?, ?, ?, ?, ?, ?, ?)",
    titre, categorie, batimentNom(c) ?? str(c.body.cite, "Lieu", 60), date, heure,
    categorie === "Annonce" ? 0 : int(c.body.capacite, "Capacité", 1, 10000), optStr(c.body.description, 1000) ?? "",
  )
  audit(c, "Activité publiée", titre)
})

route("POST", "/activites/:id/inscription", ["ETUDIANT"], (c) => {
  if (!estResident(c)) fail(409, RESERVE)
  const id = Number(c.params.id)
  c.db.tx(() => {
    const a = c.db.get("SELECT a.*, (SELECT COUNT(*) FROM inscriptions i WHERE i.activite = a.id) AS n FROM activites a WHERE a.id = ?", id)
    if (!a) fail(404, "Activité introuvable.")
    if (a.capacite === 0) fail(409, "Cette annonce ne nécessite pas d'inscription.")
    if (a.date < new Date().toISOString().slice(0, 10)) fail(409, "Cette activité est passée.")
    if (a.inscrits_initiaux + a.n >= a.capacite) fail(409, "Cette activité est complète.")
    c.db.run("INSERT OR IGNORE INTO inscriptions (activite, user_id) VALUES (?, ?)", id, c.user.id)
  })
})

route("DELETE", "/activites/:id/inscription", ["ETUDIANT"], (c) => {
  c.db.run("DELETE FROM inscriptions WHERE activite = ? AND user_id = ?", Number(c.params.id), c.user.id)
})

// ── Infrastructures & tickets ───────────────────────────────

route("GET", "/tickets", "auth", (c) => {
  // Trois périmètres : tout le parc (instruction), un bâtiment (concierge), ses propres signalements (tous les autres).
  const gere = ACCES.infrastructures.includes(c.user.role)
  const mien = gere ? batimentNom(c) : null
  const out: InfraData = {
    tickets: (!gere
      ? c.db.all("SELECT * FROM tickets WHERE user_id = ? ORDER BY created_at DESC, id DESC", c.user.id)
      : mien
        ? c.db.all("SELECT * FROM tickets WHERE cite = ? ORDER BY created_at DESC, id DESC", mien)
        : c.db.all("SELECT * FROM tickets ORDER BY created_at DESC, id DESC")
    ).map((t) => ({
      id: `TKT-${String(t.id).padStart(3, "0")}`, titre: t.titre, cite: t.cite, infra: t.infra ?? undefined, signalePar: t.signale_par,
      dateSignalement: fmtDate(t.created_at), statut: t.statut, priorite: t.priorite, assigneA: t.assigne_a,
      description: t.description, photoId: t.photo_id ?? undefined,
    })),
    infrastructures: [],
    planning: [],
    intervenants: [],
  }
  if (gere) {
    const bats = listBatiments(c.db, perimetre(c))
    // Le planning est tenu par cité (« Ancienne Cité ») ou par bâtiment : un concierge voit ce qui touche le sien.
    const ici = (cite: string) => !mien || cite === mien || bats.some((b) => b.cite.includes(cite))
    out.infrastructures = c.db.all("SELECT * FROM infrastructures ORDER BY id").filter((i) => ici(i.cite)).map((i) => ({
      id: `INF-${String(i.id).padStart(3, "0")}`, nom: i.nom, type: i.type, cite: i.cite, etat: i.etat, capacite: i.capacite,
      derniereIntervention: i.derniere_intervention === "—" ? "—" : fmtDate(i.derniere_intervention), description: i.description,
    }))
    out.planning = c.db.all("SELECT * FROM maintenances ORDER BY date").filter((m) => ici(m.cite)).map((m) => ({
      id: `MAINT-${String(m.id).padStart(3, "0")}`, titre: m.titre, cite: m.cite, date: fmtDate(m.date), duree: m.duree, technicien: m.technicien, statut: m.statut,
    }))
    out.intervenants = [...new Set([...bats.map((b) => b.concierge), ...out.planning.map((m) => m.technicien), ...out.tickets.map((t) => t.assigneA)])]
      .filter((n) => n && n !== "—" && n !== "Poste vacant")
  }
  return out
})

route("POST", "/tickets", "auth", (c) => {
  if (!c.staff && !estResident(c)) fail(409, RESERVE)
  const titre = str(c.body.titre, "Objet", 160)
  const description = str(c.body.description, "Description", 1500)
  const priorite = oneOf(c.body.priorite ?? "Normale", ["Normale", "Haute", "Critique"] as const, "Priorité")
  const photoId = optStr(c.body.photoId, 40)
  if (photoId && !c.db.get("SELECT 1 FROM files WHERE id = ? AND owner_id = ?", photoId, c.user.id)) fail(400, "Photo invalide.")

  // Pour un étudiant, le lieu est déduit de sa chambre : il ne peut pas signaler au nom d'un autre bâtiment.
  let cite = batimentNom(c) ?? optStr(c.body.cite, 60) ?? "Non précisé"
  let lieu = ""
  if (!c.staff) {
    const ch = c.db.get("SELECT d.chambre, c.batiment FROM dossiers d JOIN chambres c ON c.numero = d.chambre WHERE d.user_id = ?", c.user.id)
    cite = ch ? `Bâtiment ${ch.batiment}` : "Non précisé"
    lieu = ch ? ` (chambre ${ch.chambre})` : ""
  }
  c.db.run(
    "INSERT INTO tickets (titre, cite, infra, signale_par, user_id, priorite, description, photo_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    titre, cite, optStr(c.body.infra, 120), `${c.user.prenom} ${c.user.nom}${lieu}`, c.user.id, priorite, description, photoId,
  )
  audit(c, "Ticket créé", `${titre} — ${cite} — priorité ${priorite}`)
})

route("PATCH", "/tickets/:id", ACCES.infrastructures, (c) => {
  const id = Number(c.params.id.replace(/\D/g, ""))
  const t = c.db.get("SELECT * FROM tickets WHERE id = ?", id)
  const mien = batimentNom(c)
  if (!t || (mien && t.cite !== mien)) fail(404, "Ticket introuvable.")
  let statut: string = t.statut
  let assigne: string = t.assigne_a
  if (c.body.assigneA !== undefined) {
    assigne = optStr(c.body.assigneA, 80) ?? "—"
    if (assigne !== "—" && statut === "Signalé") statut = "Assigné"
    if (assigne === "—" && statut === "Assigné") statut = "Signalé"
  }
  if (c.body.statut !== undefined) statut = oneOf(c.body.statut, ["Signalé", "Assigné", "En cours", "Résolu", "Fermé"] as const, "Statut")
  if (["Assigné", "En cours"].includes(statut) && assigne === "—") fail(409, "Désignez d'abord un intervenant.")
  c.db.run("UPDATE tickets SET statut = ?, assigne_a = ? WHERE id = ?", statut, assigne, id)
  if (statut === "Résolu" && t.statut !== "Résolu" && t.user_id !== c.user.id)
    notifier(c.db, t.user_id, "ticket", "Signalement résolu", `Votre signalement « ${t.titre} » a été traité.`, "Maintenance")
  audit(c, "Ticket mis à jour", `TKT-${String(id).padStart(3, "0")} — ${statut} — ${assigne}`)
})

// ── Archives ────────────────────────────────────────────────

route("GET", "/archives", ACCES.archives, (c) => {
  const lisibles = categoriesArchives(c.user.role)
  return c.db.all("SELECT * FROM archives ORDER BY annee DESC, rowid DESC").filter((a) => lisibles.includes(a.categorie)).map(
    (a): ArchiveItem => ({ id: a.id, nom: a.nom, categorie: a.categorie, date: a.date, taille: a.taille, format: a.format, auteur: a.auteur, annee: a.annee, fileId: a.file_id ?? undefined }),
  )
})

route("POST", "/archives", ACCES.archives, async (c) => {
  const form = await formulaire(c.req, TAILLE_FORMULAIRE_FICHIER)
  const nom = str(form.get("nom"), "Intitulé", 200)
  const categorie = oneOf(form.get("categorie"), ARCHIVE_CATEGORIES, "Catégorie")
  if (!categoriesArchives(c.user.role).includes(categorie)) fail(403, "Votre rôle ne permet pas de verser dans cette catégorie.")
  const annee = str(form.get("annee"), "Année", 4)
  if (!/^\d{4}$/.test(annee)) fail(400, "Année invalide.")
  const f = await enregistrerFichier(c, form.get("file"))
  const n = c.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM archives WHERE annee = ?", annee)!.n
  const taille = f.taille >= 1048576 ? `${(f.taille / 1048576).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(f.taille / 1024))} Ko`
  c.db.run(
    "INSERT INTO archives (id, nom, categorie, date, taille, format, auteur, annee, file_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    `ARC-${annee}-${String(n + 1).padStart(3, "0")}-${f.id.slice(0, 4)}`, nom, categorie, fmtDate(new Date().toISOString()), taille,
    f.ext.slice(1).toUpperCase(), `${c.user.prenom} ${c.user.nom}`, annee, f.id,
  )
  audit(c, "Document archivé", `${nom} (${categorie}, ${annee})`)
})

// ── Paramètres, équipe, audit, tableau de bord ──────────────

route("GET", "/parametres", ["ADMIN"], (c) => getParametres(c.db))

route("PUT", "/parametres", ["ADMIN"], (c) => {
  const p = c.body as Parametres
  const date = (v: unknown, label: string) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : fail(400, `${label} invalide.`))
  const campagne = {
    annee: str(p.campagne?.annee, "Année académique", 20),
    depotOuvert: !!p.campagne?.depotOuvert,
    dateDebut: date(p.campagne?.dateDebut, "Date d'ouverture"),
    dateFin: date(p.campagne?.dateFin, "Date de clôture"),
    echeancePaiement: date(p.campagne?.echeancePaiement, "Échéance de paiement"),
    ageMin: int(p.campagne?.ageMin ?? getParametres(c.db).campagne.ageMin, "Âge minimum", 10, 80),
    ageMax: int(p.campagne?.ageMax ?? getParametres(c.db).campagne.ageMax, "Âge maximum", 10, 80),
  }
  if (campagne.dateFin < campagne.dateDebut) fail(400, "La clôture doit être postérieure à l'ouverture.")
  if (campagne.ageMax < campagne.ageMin) fail(400, "L'âge maximum doit être supérieur ou égal à l'âge minimum.")
  c.db.tx(() => {
    setSetting(c.db, "campagne", campagne)
    setSetting(c.db, "tarifs", { Commune: int(p.tarifs?.Commune, "Loyer chambre commune", 0, 1_000_000), Individuelle: int(p.tarifs?.Individuelle, "Loyer chambre individuelle", 0, 1_000_000) })
    if (p.etablissements !== undefined) {
      const liste = [...new Set((Array.isArray(p.etablissements) ? p.etablissements : []).map((e) => str(e, "Établissement", 120)))]
      if (liste.length === 0) fail(400, "La liste des établissements ne peut pas être vide.")
      setSetting(c.db, "etablissements", liste)
    }
    setSetting(c.db, "options", { paiementMomo: simulationPaiementAutorisee() && !!p.options?.paiementMomo, validationOcr: !!p.options?.validationOcr, notificationsSms: !!p.options?.notificationsSms, maquette3d: p.options?.maquette3d !== false })
    audit(c, "Paramètres modifiés", `Campagne ${campagne.annee} — dépôt ${campagne.depotOuvert ? "ouvert" : "fermé"}`)
  })
  return getParametres(c.db)
})

route("GET", "/equipe", ["ADMIN"], (c) =>
  c.db
    .all("SELECT * FROM users WHERE role NOT IN ('ETUDIANT', 'SUPERADMIN') ORDER BY actif DESC, role, nom")
    .map((u): EquipeMembre => ({
      id: u.id, nom: `${u.prenom} ${u.nom}`.trim(), role: u.role, email: u.email, initiales: initiales(u.prenom, u.nom),
      actif: !!u.actif, batiment: u.batiment ?? undefined,
    })),
)

/** Un concierge est affecté à un bâtiment, et un bâtiment n'a qu'un concierge actif à la fois. */
function verifierConcierge(c: Ctx, id: number) {
  const u = c.db.get("SELECT * FROM users WHERE id = ?", id)!
  if (u.role !== "CONCIERGE" || !u.actif) return
  if (!u.batiment) fail(400, "Un concierge doit être affecté à un bâtiment.")
  const autre = c.db.get("SELECT prenom, nom FROM users WHERE role = 'CONCIERGE' AND actif = 1 AND batiment = ? AND id <> ?", u.batiment, id)
  if (autre) fail(409, `Le Bâtiment ${u.batiment} a déjà un concierge (${autre.prenom} ${autre.nom}). Désactivez ou réaffectez d'abord ce compte.`)
}

function batimentValide(c: Ctx, value: unknown): string {
  const code = str(value, "Bâtiment", 2).toUpperCase()
  if (!c.db.get("SELECT 1 FROM batiments WHERE code = ?", code)) fail(400, "Bâtiment inconnu.")
  return code
}

route("POST", "/equipe", ["ADMIN"], (c) => {
  const email = str(c.body.email, "Email", 120).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "Adresse email invalide.")
  if (c.db.get("SELECT 1 FROM users WHERE email = ?", email)) fail(409, "Un compte existe déjà avec cet email.")
  const role = oneOf(c.body.role, STAFF_ROLES, "Rôle")
  const batiment = role === "CONCIERGE" ? batimentValide(c, c.body.batiment) : null
  const motDePasseProvisoire = crypto.randomBytes(9).toString("base64url")
  c.db.tx(() => {
    const id = Number(
      c.db.run(
        "INSERT INTO users (role, nom, prenom, email, batiment, password_hash) VALUES (?, ?, ?, ?, ?, ?)",
        role, str(c.body.nom, "Nom", 80), str(c.body.prenom, "Prénom", 80), email, batiment, hashPassword(motDePasseProvisoire),
      ).lastInsertRowid,
    )
    verifierConcierge(c, id)
    syncConcierge(c.db, batiment)
    audit(c, "Membre invité", `${email} — ${role}${batiment ? ` — Bâtiment ${batiment}` : ""}`)
  })
  return { motDePasseProvisoire }
})

route("PATCH", "/equipe/:id", ["ADMIN"], (c) => {
  const id = Number(c.params.id)
  if (id === c.user.id) fail(409, "Vous ne pouvez pas modifier votre propre accès.")
  const u = c.db.get("SELECT * FROM users WHERE id = ? AND role NOT IN ('ETUDIANT', 'SUPERADMIN')", id)
  if (!u) fail(404, "Membre introuvable.")
  c.db.tx(() => {
    const role = c.body.role !== undefined ? oneOf(c.body.role, STAFF_ROLES, "Rôle") : u.role
    const batiment = role !== "CONCIERGE" ? null : c.body.batiment !== undefined ? batimentValide(c, c.body.batiment) : u.batiment
    c.db.run("UPDATE users SET role = ?, batiment = ? WHERE id = ?", role, batiment, id)
    if (c.body.actif !== undefined) {
      c.db.run("UPDATE users SET actif = ? WHERE id = ?", c.body.actif ? 1 : 0, id)
      if (!c.body.actif) c.db.run("DELETE FROM sessions WHERE user_id = ?", id)
    }
    verifierConcierge(c, id)
    syncConcierge(c.db, u.batiment)
    syncConcierge(c.db, batiment)
    audit(c, "Accès modifié", `${u.email} — ${JSON.stringify(c.body)}`)
  })
})

route("GET", "/audit", ["ADMIN"], (c) => {
  journaliserAcces(c, "lecture", "journal d'audit")
  return c.db
    .all("SELECT * FROM audit_log ORDER BY created_at DESC, id DESC LIMIT 100")
    .map((a) => ({ id: a.id, date: fmtDate(a.created_at), heure: fmtHeure(a.created_at), acteur: a.acteur, action: a.action, detail: a.detail }))
})

// Le tableau de bord est composé pour chaque rôle : il ne remonte que ce que ce rôle a à traiter.
route("GET", "/dashboard", "staff", (c) => {
  const d = c.db
  const { role } = c.user
  const n = (sql: string, ...p: string[]) => d.get<{ n: number }>(sql, ...p)!.n
  const fcfa = (v: number) => `${v.toLocaleString("fr-FR")} F`
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
  type Recent = DashboardData["recents"]["items"][number]
  const dossier = (x: Record<string, any>): Recent => ({
    id: x.numero, nom: `${x.prenom} ${x.nom}`.trim(), detail: `${x.numero} · ${x.cite}`, statut: x.statut,
    initiales: initiales(x.prenom, x.nom), href: `/dcou/dossiers/${x.numero}`, photoId: photoDe(d, x.numero),
  })
  const parCite = (): DashboardData["repartition"] => {
    const bats = listBatiments(d)
    return {
      titre: "Taux d'occupation", unite: "lits",
      lignes: [...new Set(bats.map((b) => b.cite))].map((cite) => ({
        label: cite,
        valeur: bats.filter((b) => b.cite === cite).reduce((s, b) => s + b.occupe, 0),
        total: bats.filter((b) => b.cite === cite).reduce((s, b) => s + b.total, 0),
      })),
    }
  }
  const recours = n("SELECT COUNT(*) AS n FROM recours WHERE statut = 'Déposé'")
  const aValider = n("SELECT COUNT(*) AS n FROM paiements WHERE statut = 'En cours'")
  const alerte = (cle: DashboardData["alertes"][number]["cle"], label: string, valeur: number, href: string) => ({ cle, label, valeur, href })
  const encaisse = n("SELECT COALESCE(SUM(montant), 0) AS n FROM paiements WHERE statut = 'Confirmé'")
  const du = n("SELECT COALESCE(SUM(total), 0) AS n FROM dossiers WHERE chambre IS NOT NULL")

  let out: DashboardData

  if (role === "CONCIERGE") {
    const code = perimetre(c)!
    const [b] = listBatiments(d, code)
    const chambres = listChambres(d, code)
    const tickets = d.all("SELECT * FROM tickets WHERE cite = ? ORDER BY created_at DESC, id DESC", b.nom)
    const ouverts = tickets.filter((t) => !["Résolu", "Fermé"].includes(t.statut))
    const enRetard = chambres.flatMap((ch) => ch.occupants).filter((o) => !o.aJour).length
    out = {
      titre: `${b.nom} — ${b.cite}`,
      sousTitre: `Chambres ${b.type.toLowerCase()}s · ${b.niveaux} niveaux`,
      kpis: [
        { label: "Résidents", valeur: String(b.occupe), evolution: `/ ${b.total} lits (${pct(b.occupe, b.total)}%)`, tendance: "neutral" },
        { label: "Places libres", valeur: String(Math.max(0, b.total - b.occupe)), evolution: `${chambres.filter((ch) => ch.statut === "Disponible").length} chambres disponibles`, tendance: "up" },
        { label: "Chambres en maintenance", valeur: String(chambres.filter((ch) => ch.statut === "Maintenance").length), evolution: `sur ${chambres.length} chambres`, tendance: "neutral" },
        { label: "Loyers non soldés", valeur: String(enRetard), evolution: "résident(s) avec un solde restant", tendance: enRetard ? "down" : "up" },
      ],
      alertes: [alerte("tickets", "Signalements à traiter", ouverts.length, "/dcou/infrastructures")],
      recents: {
        titre: "Derniers signalements du bâtiment",
        lien: { label: "Voir tous les signalements", href: "/dcou/infrastructures" },
        items: tickets.slice(0, 5).map((t) => ({
          id: `TKT-${String(t.id).padStart(3, "0")}`, nom: t.titre, detail: `${t.signale_par} · ${fmtDate(t.created_at)}`, statut: t.statut,
          initiales: t.priorite === "Critique" ? "!!" : t.priorite === "Haute" ? "!" : "·", href: "/dcou/infrastructures",
        })),
      },
      repartition: {
        titre: "Occupation par niveau", unite: "lits",
        lignes: [...new Set(chambres.map((ch) => ch.bloc))].map((bloc) => {
          const ici = chambres.filter((ch) => ch.bloc === bloc && ch.statut !== "Maintenance")
          return { label: bloc, valeur: ici.reduce((s, ch) => s + ch.occupee, 0), total: ici.reduce((s, ch) => s + ch.capacite, 0) }
        }),
      },
    }
  } else if (role === "COMPTABLE") {
    const echoues = n("SELECT COUNT(*) AS n FROM paiements WHERE statut = 'Échoué'")
    const debiteurs = n(
      `SELECT COUNT(*) AS n FROM dossiers x WHERE x.chambre IS NOT NULL
         AND x.total > (SELECT COALESCE(SUM(montant), 0) FROM paiements p WHERE p.dossier = x.numero AND p.statut = 'Confirmé')`,
    )
    const cites = d.all<{ cite: string; du: number; paye: number }>(
      `SELECT b.cite, SUM(x.total) AS du,
         SUM((SELECT COALESCE(SUM(montant), 0) FROM paiements p WHERE p.dossier = x.numero AND p.statut = 'Confirmé')) AS paye
       FROM dossiers x JOIN chambres ch ON ch.numero = x.chambre JOIN batiments b ON b.code = ch.batiment GROUP BY b.cite ORDER BY b.cite`,
    )
    out = {
      titre: "Recettes et encaissements",
      sousTitre: "Loyers des cités universitaires UY1",
      kpis: [
        { label: "Loyers encaissés", valeur: fcfa(encaisse), evolution: `${pct(encaisse, du)}% du dû`, tendance: "up" },
        { label: "Reste à recouvrer", valeur: fcfa(Math.max(0, du - encaisse)), evolution: `${debiteurs} résident(s) concerné(s)`, tendance: "down" },
        { label: "Versements à valider", valeur: String(aValider), evolution: "déclarés au guichet", tendance: "neutral" },
        { label: "Paiements échoués", valeur: String(echoues), evolution: "refusés par l'opérateur", tendance: "neutral" },
      ],
      alertes: [alerte("paiements", "Versements à valider", aValider, "/dcou/paiements")],
      recents: {
        titre: "Dernières transactions",
        lien: { label: "Ouvrir le journal des encaissements", href: "/dcou/paiements" },
        items: d.all(`${TXN_SELECT} ORDER BY p.created_at DESC, p.id DESC LIMIT 5`).map(toTransaction).map((t) => ({
          id: t.ref, nom: t.nom, detail: `${t.ref} · ${t.montant.toLocaleString("fr-FR")} FCFA · ${t.moyen}`, statut: t.statut,
          initiales: t.initiales, href: "/dcou/paiements", photoId: t.photoId,
        })),
      },
      repartition: { titre: "Recouvrement par cité", unite: "FCFA", lignes: cites.map((x) => ({ label: x.cite, valeur: x.paye, total: x.du })) },
    }
  } else if (role === "COMMISSION") {
    const compte = (s: string) => n("SELECT COUNT(*) AS n FROM dossiers WHERE commission_statut = ?", s)
    out = {
      titre: "Commission d'attribution",
      sousTitre: "Dossiers transmis pour délibération",
      kpis: [
        { label: "À examiner", valeur: String(compte("À examiner")), evolution: "en attente d'un premier vote", tendance: "neutral" },
        { label: "En délibération", valeur: String(compte("En délibération")), evolution: "votes en cours", tendance: "neutral" },
        { label: "Retenus", valeur: String(compte("Retenu")), evolution: "décision favorable", tendance: "up" },
        { label: "Refusés", valeur: String(compte("Refusé")), evolution: "décision défavorable", tendance: "down" },
      ],
      alertes: [alerte("recours", "Recours en attente", recours, "/dcou/dossiers?statut=Refusé")],
      recents: {
        titre: "Dossiers à délibérer",
        lien: { label: "Ouvrir la séance de commission", href: "/dcou/commission" },
        items: d
          .all("SELECT * FROM dossiers WHERE commission_statut IN ('À examiner', 'En délibération') ORDER BY score DESC, numero LIMIT 5")
          .map((x) => ({ ...dossier(x), detail: `${x.numero} · score ${x.score}/100`, statut: x.commission_statut })),
      },
      repartition: parCite(),
    }
  } else {
    const total = n("SELECT COUNT(*) AS n FROM dossiers")
    const enLigne = n("SELECT COUNT(*) AS n FROM dossiers WHERE user_id IS NOT NULL")
    const momo = n("SELECT COUNT(*) AS n FROM paiements WHERE statut = 'Confirmé' AND moyen <> 'banque'")
    const confirmes = n("SELECT COUNT(*) AS n FROM paiements WHERE statut = 'Confirmé'")
    const rnv = n("SELECT COUNT(*) AS n FROM renouvellements WHERE statut = 'En attente'")
    const repartition = parCite()
    const lits = repartition.lignes.reduce((s, l) => s + l.total, 0)
    const occupes = repartition.lignes.reduce((s, l) => s + l.valeur, 0)
    const admin = role === "ADMIN"
    out = {
      titre: "Tableau de bord DCOU",
      sousTitre: "Suivi en temps réel des cités universitaires UY1",
      kpis: [
        { label: "Dossiers de la campagne", valeur: String(total), evolution: `${n("SELECT COUNT(*) AS n FROM dossiers WHERE statut IN ('Soumis', 'En examen')")} à instruire`, tendance: "neutral" },
        { label: "Déposés en ligne", valeur: total ? `${pct(enLigne, total)}%` : "—", evolution: `${enLigne} comptes étudiants`, tendance: "up" },
        // Les recettes relèvent de l'administrateur et du comptable ; le gestionnaire suit les renouvellements.
        admin
          ? { label: "Loyers encaissés", valeur: fcfa(encaisse), evolution: du ? `${pct(encaisse, du)}% du dû · ${pct(momo, confirmes)}% Mobile Money` : "", tendance: "up" }
          : { label: "Renouvellements à traiter", valeur: String(rnv), evolution: "demandes en attente de décision", tendance: "neutral" },
        { label: "Lits occupés", valeur: String(occupes), evolution: `/ ${lits} (${pct(occupes, lits)}%)`, tendance: "neutral" },
      ],
      alertes: [
        alerte("tickets", "Tickets de maintenance ouverts", n("SELECT COUNT(*) AS n FROM tickets WHERE statut NOT IN ('Résolu', 'Fermé')"), "/dcou/infrastructures"),
        alerte("recours", "Recours en attente", recours, "/dcou/dossiers?statut=Refusé"),
        admin ? alerte("paiements", "Paiements à valider", aValider, "/dcou/paiements") : alerte("renouvellements", "Renouvellements à traiter", rnv, "/dcou/renouvellements"),
      ],
      recents: {
        titre: "Dossiers récents",
        lien: { label: "Voir tous les dossiers", href: "/dcou/dossiers" },
        items: d.all("SELECT * FROM dossiers ORDER BY created_at DESC, numero DESC LIMIT 5").map(dossier),
      },
      repartition,
    }
  }
  out.alertes = out.alertes.filter((a) => a.valeur > 0)
  return out
})
