import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import type { SQLInputValue } from "node:sqlite"
import { creerConcierges, creerMembresCommission, initialiserProduction, initialiserSuperadmin, seed } from "./seed"
import { signerRecu, type RecuSignable } from "./signature"
import { ELEMENTS_ETAT_DES_LIEUX, ETABLISSEMENTS_UY1 } from "../types"
import { MAX_IMAGE_PUBLIEE } from "../medias-accueil"

// `node:sqlite` est intégré à Node ≥ 22.5 : aucune dépendance native à compiler.
// On passe par getBuiltinModule pour que le bundler ne tente pas de le résoudre.
const sqlite = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite")

/** Vrai si le dossier peut être créé et si l'on peut y écrire (sonde write). */
function inscriptible(dir: string): boolean {
  try {
    fs.mkdirSync(dir, { recursive: true })
    fs.accessSync(dir, fs.constants.W_OK)
    return true
  } catch {
    return false
  }
}

/**
 * Dossier local de la base. Sur un environnement en lecture seule (Vercel
 * serverless : `/var/task` est en EROFS), on utilise `/tmp`. Si
 * `DCOU_DATABASE_URL` est défini, ce dossier ne contient que la réplique libSQL :
 * les écritures partent vers la base distante persistante. Sans base distante,
 * les données Vercel sont éphémères : définir DCOU_SEED_DEMO=1 et
 * DCOU_DEMO_PASSWORD, ou DCOU_ADMIN_EMAIL/DCOU_ADMIN_PASSWORD.
 */
function resoudreDataDir(): string {
  const fallback = path.join(os.tmpdir(), "dcou-data")
  const explicite = process.env.DCOU_DATA_DIR
  if (explicite) {
    if (inscriptible(explicite)) return explicite
    console.warn(`[dcou] DCOU_DATA_DIR=${explicite} non inscriptible, repli sur ${fallback}`)
    return fallback
  }
  if (process.env.VERCEL || process.env.VERCEL_ENV) return fallback
  const local = path.join(process.cwd(), "data")
  return inscriptible(local) ? local : fallback
}

export const DATA_DIR = resoudreDataDir()
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads")

const SQL_ETATS_DES_LIEUX = `
CREATE TABLE IF NOT EXISTS etats_des_lieux (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT NOT NULL REFERENCES dossiers(numero) ON DELETE CASCADE,
  chambre TEXT NOT NULL,
  type TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'Brouillon',
  elements TEXT NOT NULL DEFAULT '[]',
  observations TEXT NOT NULL DEFAULT '',
  compteur_eau TEXT, compteur_electricite TEXT,
  caution_retention INTEGER NOT NULL DEFAULT 0,
  dommages INTEGER NOT NULL DEFAULT 0,
  caution_restituee INTEGER NOT NULL DEFAULT 0,
  effectue_par INTEGER REFERENCES users(id),
  signe_etudiant_le TEXT, signe_agent_le TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (dossier, type)
);
CREATE INDEX IF NOT EXISTS etats_des_lieux_chambre ON etats_des_lieux(chambre);
`

const SQL_VIE_CITE = `
CREATE TABLE IF NOT EXISTS mandats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  batiment TEXT NOT NULL REFERENCES batiments(code),
  niveau INTEGER NOT NULL DEFAULT 0,
  actif INTEGER NOT NULL DEFAULT 1,
  nomme_par INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS mandats_scope ON mandats(role, batiment, niveau) WHERE actif = 1;
CREATE INDEX IF NOT EXISTS mandats_user ON mandats(user_id);
CREATE TABLE IF NOT EXISTS nettoyage_plannings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batiment TEXT NOT NULL REFERENCES batiments(code),
  date TEXT NOT NULL,
  jour TEXT NOT NULL,
  zone TEXT NOT NULL DEFAULT 'Parties communes',
  statut TEXT NOT NULL DEFAULT 'Planifié',
  notes TEXT NOT NULL DEFAULT '',
  organisateur_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (batiment, date)
);
CREATE TABLE IF NOT EXISTS nettoyage_participants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  planning_id INTEGER NOT NULL REFERENCES nettoyage_plannings(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  statut TEXT NOT NULL DEFAULT 'À faire',
  justification TEXT,
  signe_le TEXT,
  UNIQUE (planning_id, user_id)
);
CREATE TABLE IF NOT EXISTS annonces_cite (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batiment TEXT NOT NULL REFERENCES batiments(code),
  niveau INTEGER NOT NULL DEFAULT 0,
  titre TEXT NOT NULL,
  message TEXT NOT NULL,
  auteur_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`

const SQL_ACTUALITES = `
CREATE TABLE IF NOT EXISTS actualites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titre TEXT NOT NULL,
  resume TEXT NOT NULL,
  contenu TEXT NOT NULL,
  categorie TEXT NOT NULL DEFAULT 'Site',
  batiment TEXT REFERENCES batiments(code),
  auteur_id INTEGER REFERENCES users(id),
  publie INTEGER NOT NULL DEFAULT 1,
  date_publication TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS actualites_date ON actualites(date_publication);
`

const SQL_PILOTAGE = `
CREATE TABLE IF NOT EXISTS charges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT NOT NULL REFERENCES dossiers(numero) ON DELETE CASCADE,
  type TEXT NOT NULL,
  libelle TEXT NOT NULL,
  montant INTEGER NOT NULL,
  statut TEXT NOT NULL DEFAULT 'À payer',
  echeance TEXT,
  reference TEXT,
  cree_par INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS charges_dossier ON charges(dossier);
CREATE TABLE IF NOT EXISTS cles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT NOT NULL REFERENCES dossiers(numero) ON DELETE CASCADE,
  numero_cle TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Chambre',
  remise_le TEXT,
  restitution_le TEXT,
  etat TEXT NOT NULL DEFAULT 'Remise',
  caution INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS modeles_message (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL UNIQUE,
  canal TEXT NOT NULL,
  sujet TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS acces_donnees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  acteur TEXT NOT NULL,
  action TEXT NOT NULL,
  ressource TEXT NOT NULL,
  reference TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS acces_donnees_date ON acces_donnees(created_at);
CREATE TRIGGER IF NOT EXISTS audit_log_immuable_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log immuable'); END;
CREATE TRIGGER IF NOT EXISTS audit_log_immuable_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit_log immuable'); END;
`

const SQL_P2 = `
CREATE TABLE IF NOT EXISTS documents_coffre (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT NOT NULL REFERENCES dossiers(numero) ON DELETE CASCADE,
  nom TEXT NOT NULL,
  type TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  statut TEXT NOT NULL DEFAULT 'Brouillon',
  file_id TEXT REFERENCES files(id),
  hash TEXT,
  signature TEXT,
  signe_par INTEGER REFERENCES users(id),
  signe_le TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (dossier, nom, version)
);
CREATE TABLE IF NOT EXISTS visiteurs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL, telephone TEXT, motif TEXT NOT NULL,
  dossier TEXT REFERENCES dossiers(numero), badge TEXT,
  entree_le TEXT NOT NULL DEFAULT (datetime('now')), sortie_le TEXT
);
CREATE TABLE IF NOT EXISTS colis (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT REFERENCES dossiers(numero), description TEXT NOT NULL,
  recu_le TEXT NOT NULL DEFAULT (datetime('now')), retire_le TEXT, retire_par TEXT
);
CREATE TABLE IF NOT EXISTS rendez_vous (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT REFERENCES dossiers(numero), motif TEXT NOT NULL,
  date TEXT NOT NULL, heure TEXT NOT NULL, statut TEXT NOT NULL DEFAULT 'Programmé'
);
CREATE TABLE IF NOT EXISTS demandes_colocation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dossier TEXT NOT NULL REFERENCES dossiers(numero) ON DELETE CASCADE,
  camarade_matricule TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  statut TEXT NOT NULL DEFAULT 'En attente',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS incidents_residence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT REFERENCES dossiers(numero),
  user_id INTEGER REFERENCES users(id),
  type TEXT NOT NULL, gravite TEXT NOT NULL DEFAULT 'Normale',
  description TEXT NOT NULL, statut TEXT NOT NULL DEFAULT 'Ouvert',
  suivi TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS actifs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batiment TEXT, chambre TEXT, nom TEXT NOT NULL, categorie TEXT NOT NULL,
  numero_serie TEXT, etat TEXT NOT NULL DEFAULT 'Bon', valeur INTEGER NOT NULL DEFAULT 0,
  date_acquisition TEXT, garantie_fin TEXT, statut TEXT NOT NULL DEFAULT 'En service',
  notes TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS besoins_specifiques (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dossier TEXT REFERENCES dossiers(numero),
  type TEXT NOT NULL, description TEXT NOT NULL,
  contact_urgence TEXT, statut TEXT NOT NULL DEFAULT 'En attente',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL,
  nom TEXT NOT NULL,
  prenom TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  matricule TEXT UNIQUE COLLATE NOCASE,
  telephone TEXT,
  date_naissance TEXT,
  faculte TEXT,
  niveau TEXT,
  batiment TEXT,
  password_hash TEXT NOT NULL,
  actif INTEGER NOT NULL DEFAULT 1,
  totp_secret TEXT,
  totp_actif INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  totp_pending_secret TEXT,
  totp_pending_expires_at TEXT,
  mfa_verified INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rate_limits (
  cle TEXT PRIMARY KEY, tentatives INTEGER NOT NULL, premiere INTEGER NOT NULL, derniere INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cites (nom TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS batiments (
  code TEXT PRIMARY KEY,
  nom TEXT NOT NULL,
  cite TEXT NOT NULL,
  niveaux INTEGER NOT NULL,
  type TEXT NOT NULL,
  concierge TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS chambres (
  numero TEXT PRIMARY KEY,
  batiment TEXT NOT NULL REFERENCES batiments(code),
  bloc TEXT NOT NULL,
  capacite INTEGER NOT NULL,
  maintenance INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS dossiers (
  numero TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  nom TEXT NOT NULL,
  prenom TEXT NOT NULL DEFAULT '',
  matricule TEXT NOT NULL,
  cite TEXT NOT NULL,
  type_chambre TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'Soumis',
  commission_statut TEXT,
  score INTEGER NOT NULL DEFAULT 0,
  rang_loterie INTEGER,
  telephone TEXT, email TEXT, date_naissance TEXT, lieu_naissance TEXT,
  faculte TEXT, niveau TEXT, annee TEXT, adresse TEXT,
  boursier INTEGER NOT NULL DEFAULT 0,
  handicap INTEGER NOT NULL DEFAULT 0,
  type_etudiant TEXT,
  distance_km INTEGER NOT NULL DEFAULT 0,
  ville TEXT NOT NULL DEFAULT '',
  chambre TEXT REFERENCES chambres(numero),
  total INTEGER NOT NULL,
  fiche TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS dossiers_user ON dossiers(user_id);
CREATE INDEX IF NOT EXISTS dossiers_chambre ON dossiers(chambre);
CREATE TABLE IF NOT EXISTS pieces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT NOT NULL REFERENCES dossiers(numero) ON DELETE CASCADE,
  nom TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'En attente',
  fichier TEXT,
  file_id TEXT
);
CREATE TABLE IF NOT EXISTS dossier_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT NOT NULL REFERENCES dossiers(numero) ON DELETE CASCADE,
  action TEXT NOT NULL,
  detail TEXT,
  type TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS recours (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT NOT NULL UNIQUE REFERENCES dossiers(numero) ON DELETE CASCADE,
  motif TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'Déposé',
  reponse TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS paiements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL UNIQUE,
  dossier TEXT NOT NULL REFERENCES dossiers(numero),
  moyen TEXT NOT NULL,
  telephone TEXT,
  montant INTEGER NOT NULL,
  statut TEXT NOT NULL,
  motif TEXT NOT NULL,
  recu TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  provider_ref TEXT,
  cree_par INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS commission_sessions (
  id TEXT PRIMARY KEY, titre TEXT NOT NULL, date TEXT NOT NULL, heure TEXT NOT NULL, statut TEXT NOT NULL,
  dossiers_prevus INTEGER NOT NULL DEFAULT 0, dossiers_traites INTEGER NOT NULL DEFAULT 0,
  retenus INTEGER NOT NULL DEFAULT 0, refuses INTEGER NOT NULL DEFAULT 0, presents INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS commission_membres (
  id INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT NOT NULL, role TEXT NOT NULL, initiales TEXT NOT NULL,
  presence TEXT NOT NULL DEFAULT 'Absent', signature TEXT,
  user_id INTEGER REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS commission_criteres (
  id INTEGER PRIMARY KEY AUTOINCREMENT, cle TEXT NOT NULL, critere TEXT NOT NULL, poids INTEGER NOT NULL,
  actif INTEGER NOT NULL DEFAULT 1, description TEXT
);
CREATE TABLE IF NOT EXISTS votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dossier TEXT NOT NULL REFERENCES dossiers(numero) ON DELETE CASCADE,
  session TEXT NOT NULL,
  membre TEXT NOT NULL, membre_role TEXT NOT NULL,
  decision TEXT NOT NULL, note INTEGER NOT NULL, commentaire TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (dossier, membre)
);
CREATE TABLE IF NOT EXISTS renouvellements (
  numero TEXT PRIMARY KEY,
  dossier TEXT NOT NULL UNIQUE REFERENCES dossiers(numero) ON DELETE CASCADE,
  statut TEXT NOT NULL DEFAULT 'Non répondu',
  reinscrit INTEGER NOT NULL DEFAULT 0,
  chambre_inchangee INTEGER,
  relances INTEGER NOT NULL DEFAULT 0,
  date_reponse TEXT
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, canal TEXT NOT NULL, sujet TEXT NOT NULL, message TEXT,
  destinataires TEXT NOT NULL, taux_lecture INTEGER, auteur TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS inbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notification_id INTEGER,
  titre TEXT NOT NULL, message TEXT NOT NULL, type TEXT NOT NULL,
  lu INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notif_triggers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, cle TEXT NOT NULL UNIQUE, evenement TEXT NOT NULL, canal TEXT NOT NULL,
  actif INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS activites (
  id INTEGER PRIMARY KEY AUTOINCREMENT, titre TEXT NOT NULL, categorie TEXT NOT NULL, cite TEXT NOT NULL,
  date TEXT NOT NULL, heure TEXT NOT NULL, capacite INTEGER NOT NULL DEFAULT 0,
  inscrits_initiaux INTEGER NOT NULL DEFAULT 0, description TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS inscriptions (
  activite INTEGER NOT NULL REFERENCES activites(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (activite, user_id)
);
CREATE TABLE IF NOT EXISTS associations (
  id INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT NOT NULL, cite TEXT NOT NULL, membres INTEGER NOT NULL,
  president TEXT NOT NULL, actif INTEGER NOT NULL DEFAULT 1, description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS infrastructures (
  id INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT NOT NULL, type TEXT NOT NULL, cite TEXT NOT NULL, etat TEXT NOT NULL,
  capacite TEXT NOT NULL, derniere_intervention TEXT NOT NULL, description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT, titre TEXT NOT NULL, cite TEXT NOT NULL, infra TEXT,
  signale_par TEXT NOT NULL, user_id INTEGER REFERENCES users(id),
  statut TEXT NOT NULL DEFAULT 'Signalé', priorite TEXT NOT NULL DEFAULT 'Normale',
  assigne_a TEXT NOT NULL DEFAULT '—', description TEXT NOT NULL, photo_id TEXT,
  assigne_id INTEGER REFERENCES users(id), sla_cible TEXT, resolu_le TEXT,
  satisfaction INTEGER, satisfaction_commentaire TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS maintenances (
  id INTEGER PRIMARY KEY AUTOINCREMENT, titre TEXT NOT NULL, cite TEXT NOT NULL, date TEXT NOT NULL,
  duree TEXT NOT NULL, technicien TEXT NOT NULL, statut TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS archives (
  id TEXT PRIMARY KEY, nom TEXT NOT NULL, categorie TEXT NOT NULL, date TEXT NOT NULL, taille TEXT NOT NULL,
  format TEXT NOT NULL, auteur TEXT NOT NULL, annee TEXT NOT NULL, file_id TEXT
);
CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY, nom TEXT NOT NULL, mime TEXT NOT NULL, taille INTEGER NOT NULL, chemin TEXT NOT NULL,
  owner_id INTEGER REFERENCES users(id),
  photo_identite INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, acteur TEXT NOT NULL, action TEXT NOT NULL,
  detail TEXT NOT NULL, session TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS documents_signes (
  code TEXT PRIMARY KEY, type TEXT NOT NULL, reference TEXT NOT NULL,
  payload TEXT NOT NULL, signature TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
${SQL_ETATS_DES_LIEUX}
${SQL_VIE_CITE}
${SQL_ACTUALITES}
${SQL_PILOTAGE}
${SQL_P2}
`

type Row = Record<string, any>  

interface RawStatement {
  all(...params: any[]): any[]
  get(...params: any[]): any
  run(...params: any[]): { changes: number | bigint; lastInsertRowid: number | bigint }
}
interface RawDb {
  prepare(sql: string): RawStatement
  exec(sql: string): unknown
}

/** Enveloppe minimale autour du pilote SQLite : requêtes paramétrées et transactions. */
export class Db {
  constructor(private raw: RawDb) {}

  all<T = Row>(sql: string, ...params: SQLInputValue[]): T[] {
    return this.raw.prepare(sql).all(...params) as T[]
  }
  get<T = Row>(sql: string, ...params: SQLInputValue[]): T | undefined {
    return this.raw.prepare(sql).get(...params) as T | undefined
  }
  run(sql: string, ...params: SQLInputValue[]) {
    return this.raw.prepare(sql).run(...params)
  }
  exec(sql: string) {
    this.raw.exec(sql)
  }
  /** Tout ou rien : la base est restaurée si `fn` lève une exception. */
  tx<T>(fn: () => T): T {
    this.raw.exec("BEGIN IMMEDIATE")
    try {
      const out = fn()
      this.raw.exec("COMMIT")
      return out
    } catch (e) {
      this.raw.exec("ROLLBACK")
      throw e
    }
  }
}

// Une seule connexion par processus, y compris à travers les rechargements à chaud du mode dev.
const g = globalThis as unknown as {
  __dcouDb?: Db
  __dcouSchema?: number
  __dcouSync?: () => void
  __dcouSyncAt?: number
  __dcouPilote?: "sqlite" | "libsql"
  __dcouDistante?: boolean
}
const SCHEMA_VERSION = 16

/** Informations non sensibles sur le stockage, utiles au diagnostic de déploiement. */
export function infoBase() {
  return { pilote: g.__dcouPilote ?? "sqlite", distante: !!g.__dcouDistante, synchronisation: !!g.__dcouSync }
}

/**
 * Force la synchronisation de la réplique libSQL avec la base distante.
 * Sans objet en SQLite local. Renvoie false si rien n'a été synchronisé.
 */
export function synchroniserBase(forcer = false): boolean {
  if (!g.__dcouSync) return false
  const maintenant = Date.now()
  if (!forcer && maintenant - (g.__dcouSyncAt ?? 0) < 1000) return false
  try {
    g.__dcouSync()
    g.__dcouSyncAt = Date.now()
    return true
  } catch (e) {
    console.error("[dcou] Synchronisation libSQL impossible", e)
    return false
  }
}

/** Met à niveau une base créée par une version antérieure ; les données existantes sont conservées. */
function migrate(d: Db) {
  // v2 : un compte concierge par bâtiment.
  if (!d.all<{ name: string }>("PRAGMA table_info(users)").some((c) => c.name === "batiment"))
    d.exec("ALTER TABLE users ADD COLUMN batiment TEXT")
  if (!d.get("SELECT 1 FROM users WHERE role = 'CONCIERGE' LIMIT 1")) d.tx(() => creerConcierges(d))

  // v3 : rubriques de la fiche de logement officielle, et loyer réel de la chambre individuelle (60 000 F, caution comprise).
  if (!d.all<{ name: string }>("PRAGMA table_info(dossiers)").some((c) => c.name === "fiche"))
    d.exec("ALTER TABLE dossiers ADD COLUMN fiche TEXT")
  const tarifs = d.get<{ value: string }>("SELECT value FROM settings WHERE key = 'tarifs'")
  if (tarifs && JSON.parse(tarifs.value).Individuelle === 80000)
    d.tx(() => {
      d.run("UPDATE settings SET value = ? WHERE key = 'tarifs'", JSON.stringify({ ...JSON.parse(tarifs.value), Individuelle: 60000 }))
      // Les dossiers dont les versements dépassent déjà le nouveau montant gardent l'ancien total.
      d.run(
        `UPDATE dossiers SET total = 60000 WHERE type_chambre = 'Individuelle' AND total = 80000
           AND (SELECT COALESCE(SUM(montant), 0) FROM paiements p WHERE p.dossier = dossiers.numero AND p.statut <> 'Échoué') <= 60000`,
      )
    })

  // Table créée ici aussi : un serveur de dev déjà lancé n'a pas rejoué le schéma.
  d.exec("CREATE TABLE IF NOT EXISTS cites (nom TEXT PRIMARY KEY)")
  // v4 : établissements de Yaoundé I configurables, et vrais noms des cités (remplacent ceux du jeu de démonstration).
  d.tx(() => {
    d.run("INSERT OR IGNORE INTO settings (key, value) VALUES ('etablissements', ?)", JSON.stringify(ETABLISSEMENTS_UY1))
    const renoms: [string, string][] = [
      ["Cité Bois d'Ébène", "Ancienne Cité Universitaire"],
      ["Cité des Palmiers", "Nouvelle Cité Universitaire"],
    ]
    for (const [ancien, nouveau] of renoms) {
      for (const table of ["batiments", "dossiers", "maintenances", "infrastructures", "associations", "activites"])
        d.run(`UPDATE ${table} SET cite = ? WHERE cite = ?`, nouveau, ancien)
      d.run("UPDATE commission_sessions SET titre = replace(titre, ?, ?)", ancien, nouveau)
      d.run("UPDATE dossier_events SET detail = replace(detail, ?, ?) WHERE detail LIKE ?", ancien, nouveau, `%${ancien}%`)
    }
    d.run("UPDATE maintenances SET cite = 'Ancienne Cité' WHERE cite = 'Bois d''Ébène'")
    // v5 : les cités deviennent des fiches à part entière (une cité peut exister avant d'avoir un bâtiment).
    d.run("INSERT OR IGNORE INTO cites (nom) SELECT DISTINCT cite FROM batiments")
    // Deux facultés du jeu de démonstration relevaient de Yaoundé II.
    for (const table of ["dossiers", "users"]) {
      d.run(`UPDATE ${table} SET faculte = 'Faculté des Sciences de l''Éducation' WHERE faculte = 'Faculté de Droit et Sciences Politiques'`)
      d.run(`UPDATE ${table} SET faculte = 'Faculté des Arts, Lettres et Sciences Humaines' WHERE faculte = 'Faculté des Sciences Économiques et de Gestion'`)
    }
  })

  // v6 : chaque membre de la commission est rattaché à son propre compte nominatif.
  if (!d.all<{ name: string }>("PRAGMA table_info(commission_membres)").some((c) => c.name === "user_id"))
    d.exec("ALTER TABLE commission_membres ADD COLUMN user_id INTEGER REFERENCES users(id)")
  d.exec("CREATE UNIQUE INDEX IF NOT EXISTS commission_membres_user ON commission_membres(user_id)")
  if (d.get("SELECT 1 FROM commission_membres WHERE user_id IS NULL LIMIT 1")) d.tx(() => creerMembresCommission(d))

  // v7 : documents signés (reçus et procès-verbaux) vérifiables par QR code.
  d.exec(`CREATE TABLE IF NOT EXISTS documents_signes (
    code TEXT PRIMARY KEY, type TEXT NOT NULL, reference TEXT NOT NULL,
    payload TEXT NOT NULL, signature TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`)
  for (const p of d.all<RecuSignable>("SELECT p.*, d.nom, d.prenom, d.matricule, d.chambre FROM paiements p JOIN dossiers d ON d.numero = p.dossier WHERE p.statut = 'Confirmé'"))
    signerRecu(d, p)

  // v8 : états des lieux d'entrée/sortie ; une entrée est ouverte pour chaque logement occupé.
  d.exec(SQL_ETATS_DES_LIEUX)
  const elements = JSON.stringify(ELEMENTS_ETAT_DES_LIEUX.map((e) => ({ ...e, etat: "Bon" })))
  for (const r of d.all<{ numero: string; chambre: string }>("SELECT numero, chambre FROM dossiers WHERE chambre IS NOT NULL"))
    d.run(
      "INSERT OR IGNORE INTO etats_des_lieux (dossier, chambre, type, statut, elements) VALUES (?, ?, 'Entrée', 'Brouillon', ?)",
      r.numero, r.chambre, elements,
    )

  // v9 : 2FA TOTP et limitation de débit persistante.
  if (!d.all<{ name: string }>("PRAGMA table_info(users)").some((c) => c.name === "totp_secret"))
    d.exec("ALTER TABLE users ADD COLUMN totp_secret TEXT")
  if (!d.all<{ name: string }>("PRAGMA table_info(users)").some((c) => c.name === "totp_actif"))
    d.exec("ALTER TABLE users ADD COLUMN totp_actif INTEGER NOT NULL DEFAULT 0")
  d.exec("CREATE TABLE IF NOT EXISTS rate_limits (cle TEXT PRIMARY KEY, tentatives INTEGER NOT NULL, premiere INTEGER NOT NULL, derniere INTEGER NOT NULL)")

  // v10 : mandats de délégué de bâtiment / chef de palier, planning de nettoyage et annonces de cité.
  d.exec(SQL_VIE_CITE)

  // v11 : actualités publiées par les responsables.
  d.exec(SQL_ACTUALITES)

  // v12 : pilotage administratif (SLA, grand livre, clés, modèles, accès aux données, audit immuable).
  for (const [table, colonne, definition] of [
    ["tickets", "assigne_id", "INTEGER REFERENCES users(id)"],
    ["tickets", "sla_cible", "TEXT"],
    ["tickets", "resolu_le", "TEXT"],
    ["tickets", "satisfaction", "INTEGER"],
    ["tickets", "satisfaction_commentaire", "TEXT"],
    ["paiements", "cree_par", "INTEGER REFERENCES users(id)"],
    ["etats_des_lieux", "dommages", "INTEGER NOT NULL DEFAULT 0"],
    ["etats_des_lieux", "caution_restituee", "INTEGER NOT NULL DEFAULT 0"],
  ] as const)
    if (!d.all<{ name: string }>(`PRAGMA table_info(${table})`).some((c) => c.name === colonne))
      d.exec(`ALTER TABLE ${table} ADD COLUMN ${colonne} ${definition}`)
  d.exec(SQL_PILOTAGE)
  for (const [nom, canal, sujet, message] of [
    ["Rappel de loyer", "SMS", "Rappel de loyer", "Bonjour, votre loyer de la cité universitaire reste à régulariser. Merci de vous rapprocher de la DCOU."],
    ["Chambre attribuée", "SMS + Email", "Votre chambre a été attribuée", "Votre demande de logement a été retenue. Consultez votre espace pour connaître votre chambre et effectuer le paiement."],
    ["Maintenance résolue", "Email", "Votre panne a été traitée", "Le signalement que vous avez déposé a été résolu. Merci de votre patience."],
  ] as const)
    d.run("INSERT OR IGNORE INTO modeles_message (nom, canal, sujet, message) VALUES (?, ?, ?, ?)", nom, canal, sujet, message)

  // v13 : services P2 (coffre-fort documentaire, front desk, attente/loterie, colocation, incidents, actifs, accessibilité).
  if (!d.all<{ name: string }>("PRAGMA table_info(dossiers)").some((c) => c.name === "rang_loterie"))
    d.exec("ALTER TABLE dossiers ADD COLUMN rang_loterie INTEGER")
  d.exec(SQL_P2)

  // v14 : date de naissance du compte étudiant, pour contrôler l'âge d'accès à la cité.
  if (!d.all<{ name: string }>("PRAGMA table_info(users)").some((c) => c.name === "date_naissance"))
    d.exec("ALTER TABLE users ADD COLUMN date_naissance TEXT")

  for (const [table, colonne, definition] of [
    ["sessions", "totp_pending_secret", "TEXT"],
    ["sessions", "totp_pending_expires_at", "TEXT"],
    ["sessions", "mfa_verified", "INTEGER NOT NULL DEFAULT 0"],
    ["files", "photo_identite", "INTEGER NOT NULL DEFAULT 0"],
  ] as const) {
    if (!d.all<{ name: string }>(`PRAGMA table_info(${table})`).some((c) => c.name === colonne))
      d.exec(`ALTER TABLE ${table} ADD COLUMN ${colonne} ${definition}`)
  }

  d.exec(`
    CREATE TABLE IF NOT EXISTS medias_accueil (
      id TEXT PRIMARY KEY,
      cite TEXT UNIQUE REFERENCES cites(nom) ON UPDATE CASCADE ON DELETE CASCADE,
      image BLOB NOT NULL CHECK (length(image) <= ${MAX_IMAGE_PUBLIEE}),
      largeur INTEGER NOT NULL,
      hauteur INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS medias_accueil_bandeau ON medias_accueil ((1)) WHERE cite IS NULL;
  `)
  initialiserSuperadmin(d)
}

/**
 * Pilote SQLite local (`node:sqlite`) ou libSQL/Turso.
 * Avec `DCOU_DATABASE_URL`, libSQL ouvre une réplique embarquée dans DATA_DIR :
 * les lectures sont locales et les écritures sont transmises à la base distante
 * persistante, ce qui rend les données durables même sur un serveur sans disque.
 */
function ouvrirBase(chemin: string): { raw: RawDb; libsql: boolean; sync?: () => void } {
  const syncUrl = process.env.DCOU_DATABASE_URL
  if (syncUrl || process.env.DCOU_DB_DRIVER === "libsql") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- le pilote natif est chargé uniquement si configuré
    const Database = require("libsql") as typeof import("libsql")
    const options: Record<string, unknown> = {}
    if (syncUrl) {
      options.syncUrl = syncUrl
      if (process.env.DCOU_DATABASE_TOKEN) options.authToken = process.env.DCOU_DATABASE_TOKEN
      options.syncPeriod = Number(process.env.DCOU_SYNC_PERIOD ?? 5)
    }
    const base = new Database(chemin, options as never)
    // Première synchronisation avant toute lecture : la réplique locale part de la base distante.
    if (syncUrl) base.sync()
    return { raw: base as unknown as RawDb, libsql: true, sync: syncUrl ? () => base.sync() : undefined }
  }
  const raw = new sqlite.DatabaseSync(chemin)
  return { raw: raw as unknown as RawDb, libsql: false }
}

export function db(): Db {
  if (!g.__dcouDb) {
    try {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true })
    } catch (e) {
      // Dossier déjà résolu comme inscriptible : ne pas empêcher l'ouverture de la base.
      console.warn(`[dcou] Création de ${UPLOAD_DIR} impossible :`, e)
    }
    const { raw, libsql, sync } = ouvrirBase(path.join(DATA_DIR, "dcou.db"))
    g.__dcouSync = sync
    g.__dcouPilote = libsql ? "libsql" : "sqlite"
    g.__dcouDistante = !!sync
    raw.exec(
      libsql
        ? "PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;"
        : "PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;",
    )
    raw.exec(schema)
    const d = new Db(raw)
    if (!d.get("SELECT 1 FROM users LIMIT 1")) {
      // Base neuve : jeu de démonstration uniquement hors production ou sur demande explicite.
      const demo = process.env.NODE_ENV !== "production" || process.env.DCOU_SEED_DEMO === "1"
      d.tx(() => (demo ? seed(d) : initialiserProduction(d)))
    }
    g.__dcouDb = d
  }
  // Vérifié à chaque appel : un serveur de dev déjà lancé se met à niveau sans redémarrage.
  if (g.__dcouSchema !== SCHEMA_VERSION) {
    migrate(g.__dcouDb)
    g.__dcouSchema = SCHEMA_VERSION
  }
  return g.__dcouDb
}
