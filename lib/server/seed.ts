import crypto from "node:crypto"
import type { Db } from "./db"
import { hashPassword, verifyPassword } from "./http"
import { calculateDynamicScore } from "../scoring"
import { ETABLISSEMENTS_UY1, type FicheLogementData } from "../types"
import {
  activites,
  archives,
  associations,
  commissionMembres,
  infrastructures,
  notifAutomatiques,
  notifications,
  planningMaintenance,
  tickets,
} from "../mock-data"

/** Mot de passe des comptes de démonstration. En production, il doit être fourni explicitement. */
export function motDePasseDemo(): string {
  const mdp = process.env.DCOU_DEMO_PASSWORD
  if (mdp) {
    if (mdp.length < 8) throw new Error("DCOU_DEMO_PASSWORD doit contenir au moins 8 caractères.")
    return mdp
  }
  if (process.env.NODE_ENV === "production")
    throw new Error("DCOU_DEMO_PASSWORD est requis pour charger le jeu de démonstration en production (DCOU_SEED_DEMO=1).")
  return "dcou2025"
}

/** Mot de passe des comptes créés par migration : jamais de valeur par défaut connue en production. */
function hashComptesMigration(): string {
  const mdp = process.env.DCOU_DEMO_PASSWORD ?? (process.env.NODE_ENV === "production" ? crypto.randomBytes(18).toString("base64url") : "dcou2025")
  return hashPassword(mdp)
}

/** Comptes nominatifs des membres de la commission (un seul vote par compte). */
const comptesMembresCommission: Record<string, { prenom: string; nom: string; email: string }> = {
  "Pr. Essama Joseph": { prenom: "Joseph", nom: "Essama", email: "j.essama@dcou.uy1.cm" },
  "Dr. Nkolo Martine": { prenom: "Martine", nom: "Nkolo", email: "m.nkolo@dcou.uy1.cm" },
  "M. Tchouamou René": { prenom: "René", nom: "Tchouamou", email: "r.tchouamou@dcou.uy1.cm" },
  "Mme Abega Clarisse": { prenom: "Clarisse", nom: "Abega", email: "c.abega@dcou.uy1.cm" },
  "M. Owona Bertrand": { prenom: "Bertrand", nom: "Owona", email: "b.owona@dcou.uy1.cm" },
}

/** Année de début de la campagne en cours (la rentrée a lieu en septembre). */
export function anneeCampagne(now = new Date()): number {
  return now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1
}

/** Date SQLite (UTC) située `jours` jours avant maintenant. */
function ilYA(jours: number, heure = 10): string {
  const d = new Date(Date.now() - jours * 86400_000)
  d.setUTCHours(heure, (jours * 17) % 60, 0, 0)
  return d.toISOString().slice(0, 19).replace("T", " ")
}
const dateDouala = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" })
const dansJ = (jours: number) => dateDouala.format(new Date(Date.now() + jours * 86400_000))

const BE = "Ancienne Cité Universitaire"
const PA = "Nouvelle Cité Universitaire"

const batiments = [
  ["A", BE, "Commune", "Mme Essomba Régine"],
  ["B", BE, "Commune", "M. Victor Onana"],
  ["C", BE, "Individuelle", "Mme Sylvie Ngo Bell"],
  ["L", BE, "Commune", "M. Bekolo Pascal"],
  ["D", PA, "Commune", "M. Thomas Abanda"],
  ["E", PA, "Individuelle", "Mme Brigitte Fouda"],
  ["G", PA, "Commune", "M. Jean-Marc Manga"],
  ["I", PA, "Commune", "Mme Hélène Nkoa"],
] as const

/** Concierge de chaque bâtiment : [prénom, nom]. */
const concierges: Record<string, [string, string]> = {
  A: ["Régine", "Essomba"], B: ["Victor", "Onana"], C: ["Sylvie", "Ngo Bell"], L: ["Pascal", "Bekolo"],
  D: ["Thomas", "Abanda"], E: ["Brigitte", "Fouda"], G: ["Jean-Marc", "Manga"], I: ["Hélène", "Nkoa"],
}

/** Crée le compte du concierge de chaque bâtiment qui n'en a pas encore (identifiant : concierge.<code>@dcou.uy1.cm). */
export function creerConcierges(d: Db, hash = hashComptesMigration()) {
  d.all<{ code: string; concierge: string }>("SELECT code, concierge FROM batiments ORDER BY code").forEach((b, i) => {
    if (d.get("SELECT 1 FROM users WHERE role = 'CONCIERGE' AND batiment = ?", b.code)) return
    // Bâtiment hors jeu de données : on reprend le nom inscrit au registre, sans la civilité.
    const mots = b.concierge.replace(/^(M\.|Mme|Mlle)\s+/, "").split(" ")
    const [prenom, nom] = concierges[b.code] ?? [mots[0], mots.slice(1).join(" ") || mots[0]]
    d.run(
      "INSERT OR IGNORE INTO users (role, nom, prenom, email, telephone, batiment, password_hash) VALUES ('CONCIERGE', ?, ?, ?, ?, ?, ?)",
      nom, prenom, `concierge.${b.code.toLowerCase()}@dcou.uy1.cm`, `+237 6 77 0${i} 20 ${10 + i}`, b.code, hash,
    )
  })
}

/** Rattache chaque membre de la commission à un compte nominatif, créé si nécessaire. */
export function creerMembresCommission(d: Db, hash = hashComptesMigration()) {
  for (const [nomComplet, infos] of Object.entries(comptesMembresCommission)) {
    const m = d.get<{ id: number; user_id: number | null }>("SELECT id, user_id FROM commission_membres WHERE nom = ?", nomComplet)
    if (!m || m.user_id) continue
    let u = d.get<{ id: number }>("SELECT id FROM users WHERE email = ? AND role = 'COMMISSION'", infos.email)
    if (!u) {
      const id = Number(
        d.run(
          "INSERT INTO users (role, nom, prenom, email, password_hash) VALUES ('COMMISSION', ?, ?, ?, ?)",
          infos.nom, infos.prenom, infos.email, hash,
        ).lastInsertRowid,
      )
      u = { id }
    }
    d.run("UPDATE commission_membres SET user_id = ? WHERE id = ?", u.id, m.id)
  }
}

const criteres = [
  ["boursier", "Statut boursier", 30, 1, "Bourse d'État ou aide sociale reconnue"],
  ["distance", "Distance domicile / campus", 25, 1, "Éloignement du foyer familial par rapport à Yaoundé"],
  ["annee", "Année d'étude (priorité L1/M1)", 20, 1, "Priorité aux primo-entrants de chaque cycle"],
  ["social", "Situation sociale (handicap, orphelin, soutien de famille)", 15, 1, "Vulnérabilité reconnue par le service social"],
  ["academique", "Résultats académiques", 10, 0, "Moyenne de l'année précédente (non renseignée à ce jour)"],
] as const

interface SeedDossier {
  nom: string
  prenom: string
  matricule: string
  cite: string
  type: "Commune" | "Individuelle"
  statut: string
  faculte: string
  niveau: string
  ville: string
  km: number
  sexe: "MASCULIN" | "FÉMININ"
  boursier: boolean
  handicap?: boolean
  chambre?: string
  paye?: number
  jours: number
  compte?: boolean
  refus?: string
}

const nommes: SeedDossier[] = [
  { nom: "Mballa Nguema", prenom: "Aline", matricule: "21A0457UY1", cite: BE, type: "Commune", statut: "Attribué", faculte: "Faculté des Sciences", niveau: "Licence 3", ville: "Bafoussam", km: 290, sexe: "FÉMININ", boursier: true, chambre: "A-204", paye: 35000, jours: 22, compte: true },
  { nom: "Fotso", prenom: "Junior", matricule: "22B1180UY1", cite: PA, type: "Commune", statut: "En examen", faculte: "Faculté des Sciences de l'Éducation", niveau: "Licence 2", ville: "Yaoundé", km: 8, sexe: "MASCULIN", boursier: false, jours: 21, compte: true },
  { nom: "Ekani", prenom: "Carine", matricule: "21C0902UY1", cite: BE, type: "Commune", statut: "Retenu", faculte: "Faculté des Sciences", niveau: "Licence 3", ville: "Douala", km: 240, sexe: "FÉMININ", boursier: true, jours: 21, compte: true },
  { nom: "Atangana", prenom: "Boris", matricule: "23A0044UY1", cite: PA, type: "Individuelle", statut: "Refusé", faculte: "Faculté des Arts, Lettres et Sciences Humaines", niveau: "Master 1", ville: "Yaoundé", km: 3, sexe: "MASCULIN", boursier: false, jours: 20, compte: true, refus: "Acte de naissance non conforme, domicile familial à Yaoundé" },
  { nom: "Bilon", prenom: "Sandra", matricule: "22A0731UY1", cite: PA, type: "Commune", statut: "Soumis", faculte: "Faculté des Arts, Lettres et Sciences Humaines", niveau: "Licence 1", ville: "Ngaoundéré", km: 850, sexe: "FÉMININ", boursier: true, jours: 3, compte: true },
  { nom: "Ndzana", prenom: "Yves", matricule: "21B0556UY1", cite: PA, type: "Commune", statut: "Attribué", faculte: "École Nationale Supérieure Polytechnique de Yaoundé", niveau: "Master 1", ville: "Ebolowa", km: 160, sexe: "MASCULIN", boursier: false, chambre: "G-102", paye: 50000, jours: 19, compte: true },
  { nom: "Manga", prenom: "Larissa", matricule: "23C0218UY1", cite: BE, type: "Commune", statut: "En examen", faculte: "Faculté de Médecine et des Sciences Biomédicales", niveau: "Licence 1", ville: "Bertoua", km: 340, sexe: "FÉMININ", boursier: true, handicap: true, jours: 18, compte: true },
  { nom: "Owona", prenom: "Cédric", matricule: "22B0489UY1", cite: PA, type: "Commune", statut: "Soumis", faculte: "Institut Universitaire de Technologie du Bois de Mbalmayo", niveau: "Licence 2", ville: "Mbalmayo", km: 50, sexe: "MASCULIN", boursier: false, jours: 2, compte: true },
]

const prenoms = ["Arnaud", "Brenda", "Christian", "Diane", "Éric", "Fabiola", "Gaël", "Honorine", "Ibrahim", "Joëlle", "Kevin", "Léa", "Marcel", "Nadège", "Olivier", "Prisca", "Rodrigue", "Solange", "Thierry", "Ursule"]
const noms = ["Abessolo", "Biya", "Chouta", "Djomo", "Essono", "Fokou", "Garga", "Hamadou", "Kamga", "Lontsi", "Mvondo", "Ngono", "Onana", "Pokam", "Tchakounté", "Wamba", "Yomba", "Zogo", "Nkoulou", "Etoa"]
const villes: [string, number][] = [["Douala", 240], ["Bafoussam", 290], ["Garoua", 1100], ["Bamenda", 370], ["Bertoua", 340], ["Kribi", 280], ["Maroua", 1300], ["Ebolowa", 160], ["Yaoundé", 5], ["Dschang", 330]]
const facs = ["Faculté des Sciences", "Faculté des Arts, Lettres et Sciences Humaines", "Faculté de Médecine et des Sciences Biomédicales", "Faculté des Sciences de l'Éducation", "École Normale Supérieure de Yaoundé"]
const niveaux = ["Licence 1", "Licence 2", "Licence 3", "Master 1", "Master 2"]

/** Dossiers complémentaires, générés de façon déterministe, pour un registre réaliste. */
function generes(): SeedDossier[] {
  const statuts = [...Array(22).fill("Attribué"), ...Array(6).fill("Retenu"), ...Array(6).fill("En examen"), ...Array(4).fill("Soumis"), ...Array(2).fill("Refusé")]
  // Chaque dossier attribué reçoit une chambre vide distincte : les salles communes ne mélangent pas les sexes.
  const libres: string[] = []
  for (const [code] of batiments)
    for (let n = 1; n <= 3; n++)
      for (let i = 1; i <= 10; i++) {
        const numero = `${code}-${n}${String(i).padStart(2, "0")}`
        if (numero === "A-204" || numero === "G-102" || numero === "D-110") continue
        libres.push(numero)
      }

  return statuts.map((statut, i) => {
    const [ville, km] = villes[(i * 3) % villes.length]
    const chambre = statut === "Attribué" ? libres[(i * 11) % libres.length] : undefined
    if (chambre) libres.splice(libres.indexOf(chambre), 1)
    const type = chambre ? (batiments.find((b) => b[0] === chambre[0])![2] as "Commune" | "Individuelle") : i % 4 === 0 ? "Individuelle" : "Commune"
    const total = type === "Commune" ? 50000 : 60000
    return {
      nom: noms[(i * 7) % noms.length],
      prenom: prenoms[i % prenoms.length],
      matricule: `${21 + (i % 4)}${"ABCD"[i % 4]}${String(1000 + i * 37).padStart(4, "0")}UY1`,
      cite: chambre ? batiments.find((b) => b[0] === chambre[0])![1] : i % 2 ? PA : BE,
      type,
      statut,
      faculte: facs[i % facs.length],
      niveau: niveaux[i % niveaux.length],
      ville,
      km,
      sexe: i % 2 === 0 ? "MASCULIN" : "FÉMININ",
      boursier: i % 3 === 0,
      handicap: i === 23,
      chambre,
      paye: chambre ? [total, total, Math.round(total / 2 / 1000) * 1000, 0][i % 4] : 0,
      jours: 30 - (i % 25),
      refus: statut === "Refusé" ? "Dossier non prioritaire au regard des critères de la commission" : undefined,
    }
  })
}

/** Fiche de logement cohérente pour les dossiers de démonstration. */
function ficheSeed(s: SeedDossier, idx: number): FicheLogementData {
  return {
    sexe: s.sexe,
    residenceActuelle: `${s.ville}, Cameroun`,
    nationalite: "Camerounaise",
    regionOrigine: "Centre",
    departementOrigine: "Mfoundi",
    filiere: s.faculte,
    classeReprise: "",
    dejaHabite: false,
    premiereAnnee: "",
    derniereAnnee: "",
    nomPere: `M. ${s.nom}`,
    professionPere: "Fonctionnaire",
    nomMere: `Mme ${s.nom}`,
    professionMere: "Commerçante",
    correspondant: "M. Etoundi Paul",
    telephoneCorrespondant: "+237 6 99 00 00 00",
    villeCorrespondant: "Yaoundé",
    sport: idx % 2 === 0,
    art: idx % 3 === 0,
    engagementLe: ilYA(s.jours, 8).slice(0, 10),
  }
}

/**
 * Initialise une base vide en production sans jeu de démonstration : un compte administrateur
 * issu de l'environnement, des paramètres neutres (dépôt fermé) et les critères par défaut.
 */
export function initialiserProduction(d: Db) {
  const email = process.env.DCOU_ADMIN_EMAIL?.trim().toLowerCase()
  const motDePasse = process.env.DCOU_ADMIN_PASSWORD
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Base vide en production : définissez DCOU_ADMIN_EMAIL et DCOU_ADMIN_PASSWORD pour créer le compte administrateur.")
  if (!motDePasse || motDePasse.length < 8)
    throw new Error("DCOU_ADMIN_PASSWORD doit contenir au moins 8 caractères.")
  const Y = anneeCampagne()
  const settings = {
    campagne: { annee: `${Y} – ${Y + 1}`, depotOuvert: false, dateDebut: dansJ(0), dateFin: dansJ(60), echeancePaiement: dansJ(75) },
    tarifs: { Commune: 50000, Individuelle: 60000 },
    options: { paiementMomo: false, validationOcr: false, notificationsSms: false, maquette3d: false },
    etablissements: ETABLISSEMENTS_UY1,
    activeSession: "",
  }
  for (const [k, v] of Object.entries(settings))
    d.run("INSERT INTO settings (key, value) VALUES (?, ?)", k, JSON.stringify(v))
  for (const [cle, critere, poids, actif, description] of criteres)
    d.run("INSERT INTO commission_criteres (cle, critere, poids, actif, description) VALUES (?, ?, ?, ?, ?)", cle, critere, poids, actif, description)
  d.run(
    "INSERT INTO users (role, nom, prenom, email, password_hash) VALUES ('ADMIN', ?, ?, ?, ?)",
    process.env.DCOU_ADMIN_NOM?.trim() || "Admin",
    process.env.DCOU_ADMIN_PRENOM?.trim() || "DCOU",
    email,
    hashPassword(motDePasse),
  )
  d.run(
    "INSERT INTO audit_log (acteur, action, detail) VALUES ('Système', 'Base initialisée', ?)",
    `Compte administrateur ${email} créé ; campagne ${settings.campagne.annee} fermée en attente de configuration`,
  )
}

/**
 * Aligne le compte administrateur sur `DCOU_ADMIN_EMAIL` / `DCOU_ADMIN_PASSWORD`.
 * Appelé même si la base contient déjà des données : en production, ces variables
 * restent la source de vérité au démarrage.
 */
export function assurerAdmin(d: Db) {
  const email = process.env.DCOU_ADMIN_EMAIL?.trim().toLowerCase()
  const mdp = process.env.DCOU_ADMIN_PASSWORD
  if (!email && !mdp) return
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("DCOU_ADMIN_EMAIL doit être une adresse email valide.")
  if (!mdp || mdp.length < 8)
    throw new Error("DCOU_ADMIN_PASSWORD doit contenir au moins 8 caractères.")

  const existant = d.get("SELECT * FROM users WHERE email = ?", email)
  if (existant) {
    if (existant.role !== "ADMIN")
      throw new Error(`DCOU_ADMIN_EMAIL appartient déjà à un compte ${existant.role} : utilisez une autre adresse.`)
    const motDePasseChange = !verifyPassword(mdp, existant.password_hash)
    if (motDePasseChange || !existant.actif)
      d.tx(() => {
        d.run(
          "UPDATE users SET password_hash = ?, actif = 1 WHERE id = ?",
          motDePasseChange ? hashPassword(mdp) : existant.password_hash,
          existant.id,
        )
        d.run(
          "INSERT INTO audit_log (acteur, action, detail) VALUES ('Système', 'Compte administrateur synchronisé', ?)",
          email,
        )
      })
    return
  }

  d.tx(() => {
    d.run(
      "INSERT INTO users (role, nom, prenom, email, password_hash) VALUES ('ADMIN', ?, ?, ?, ?)",
      process.env.DCOU_ADMIN_NOM?.trim() || "Admin",
      process.env.DCOU_ADMIN_PRENOM?.trim() || "DCOU",
      email,
      hashPassword(mdp),
    )
    d.run(
      "INSERT INTO audit_log (acteur, action, detail) VALUES ('Système', 'Compte administrateur créé', ?)",
      `Compte ${email} créé depuis l'environnement`,
    )
  })
}

export function seed(d: Db) {
  const Y = anneeCampagne()
  const hash = hashPassword(motDePasseDemo())

  // ── Comptes du personnel ──
  const staff = [
    ["ADMIN", "Abena", "Daniel", "d.abena@dcou.uy1.cm"],
    ["GESTIONNAIRE", "Nkolo", "Pauline", "p.nkolo@dcou.uy1.cm"],
    ["COMPTABLE", "Tchami", "Hervé", "h.tchami@dcou.uy1.cm"],
    ["COMMISSION", "Essama", "Joseph", "j.essama@dcou.uy1.cm"],
  ]
  for (const [role, nom, prenom, email] of staff)
    d.run("INSERT INTO users (role, nom, prenom, email, password_hash) VALUES (?, ?, ?, ?, ?)", role, nom, prenom, email, hash)

  // ── Paramètres ──
  // Fenêtre de démonstration centrée sur aujourd'hui : le dépôt reste utilisable quelle que soit la date.
  const campagne = {
    annee: `${Y} – ${Y + 1}`,
    depotOuvert: true,
    dateDebut: dansJ(-30),
    dateFin: dansJ(60),
    echeancePaiement: dansJ(75),
  }
  const settings = {
    campagne,
    tarifs: { Commune: 50000, Individuelle: 60000 },
    options: { paiementMomo: true, validationOcr: false, notificationsSms: true, maquette3d: true },
    etablissements: ETABLISSEMENTS_UY1,
    activeSession: "SES-003",
  }
  for (const [k, v] of Object.entries(settings)) d.run("INSERT INTO settings (key, value) VALUES (?, ?)", k, JSON.stringify(v))

  // ── Parc immobilier : 8 bâtiments, 3 niveaux, 10 chambres par niveau ──
  for (const [code, cite, type, concierge] of batiments) {
    d.run("INSERT INTO batiments (code, nom, cite, niveaux, type, concierge) VALUES (?, ?, ?, 3, ?, ?)", code, `Bâtiment ${code}`, cite, type, concierge)
    for (let n = 1; n <= 3; n++)
      for (let i = 1; i <= 10; i++)
        d.run(
          "INSERT INTO chambres (numero, batiment, bloc, capacite, maintenance) VALUES (?, ?, ?, ?, ?)",
          `${code}-${n}${String(i).padStart(2, "0")}`, code, `Niveau ${n}`, type === "Commune" ? 2 : 1, code === "D" && n === 1 && i === 10 ? 1 : 0,
        )
  }
  d.run("INSERT OR IGNORE INTO cites (nom) SELECT DISTINCT cite FROM batiments")
  creerConcierges(d, hash)

  // ── Commission ──
  for (const [cle, critere, poids, actif, description] of criteres)
    d.run("INSERT INTO commission_criteres (cle, critere, poids, actif, description) VALUES (?, ?, ?, ?, ?)", cle, critere, poids, actif, description)
  const crits = criteres.map(([cle, critere, poids, actif]) => ({ id: cle, cle, critere, poids, actif: !!actif }))
  for (const m of commissionMembres)
    d.run(
      "INSERT INTO commission_membres (nom, role, initiales, presence, signature) VALUES (?, ?, ?, ?, ?)",
      m.nom, m.role, m.initiales, m.vote, m.vote === "Présent" ? `SIG-${m.initiales}-${Y}` : null,
    )
  creerMembresCommission(d, hash)
  const sessions = [
    ["SES-001", "Session 1 — Examen des dossiers prioritaires", ilYA(14), "09:00 – 12:30", "Clôturée", 12, 12, 9, 3, 4],
    ["SES-002", "Session 2 — Dossiers boursiers et situations sociales", ilYA(7), "09:00 – 13:00", "Clôturée", 18, 18, 13, 5, 5],
    ["SES-003", `Session 3 — Dossiers réguliers (${BE})`, ilYA(0), "09:00 – 16:00", "En cours", 0, 0, 0, 0, 0],
    ["SES-004", `Session 4 — Dossiers réguliers (${PA})`, dansJ(7), "09:00 – 16:00", "Programmée", 0, 0, 0, 0, 0],
    ["SES-005", "Session 5 — Recours et cas spéciaux", dansJ(14), "10:00 – 12:00", "Programmée", 0, 0, 0, 0, 0],
  ]
  for (const s of sessions) d.run("INSERT INTO commission_sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ...s)

  // ── Dossiers, pièces, historique, votes, paiements, renouvellements ──
  const votants = commissionMembres.filter((m) => m.vote === "Présent")
  let seq = 4860
  let txn = 88900
  let rnv = 1020
  ;[...generes(), ...nommes].forEach((s, idx) => {
    const numero = `DCOU-${Y}-${String(++seq).padStart(5, "0")}`
    const email = s.compte ? `${s.prenom}.${s.nom.split(" ")[0]}@etu.uy1.cm`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") : null
    let userId: number | null = null
    if (s.compte) {
      userId = Number(
        d.run(
          "INSERT INTO users (role, nom, prenom, email, matricule, telephone, faculte, niveau, password_hash) VALUES ('ETUDIANT', ?, ?, ?, ?, ?, ?, ?, ?)",
          s.nom, s.prenom, email, s.matricule, `+237 6 9${idx % 10} ${10 + idx} 34 56`, s.faculte, s.niveau, hash,
        ).lastInsertRowid,
      )
    }
    const decide = ["Retenu", "Attribué", "Refusé"].includes(s.statut)
    const commission = s.statut === "Soumis" ? null : s.statut === "En examen" ? (idx % 2 ? "En délibération" : "À examiner") : s.statut === "Refusé" ? "Refusé" : "Retenu"
    const total = s.type === "Commune" ? 50000 : 60000
    d.run(
      `INSERT INTO dossiers (numero, user_id, nom, prenom, matricule, cite, type_chambre, statut, commission_statut, score,
        telephone, email, date_naissance, lieu_naissance, faculte, niveau, annee, adresse, boursier, handicap, type_etudiant,
        distance_km, ville, chambre, total, fiche, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      numero, userId, s.nom, s.prenom, s.matricule, s.cite, s.type, s.statut, commission,
      calculateDynamicScore({ boursier: s.boursier, distanceKm: s.km, handicap: s.handicap, niveau: s.niveau }, crits),
      `+237 6 9${idx % 10} ${10 + idx} 34 56`, email ?? `${s.matricule.toLowerCase()}@etu.uy1.cm`,
      `${String(1 + (idx % 27)).padStart(2, "0")}/0${1 + (idx % 9)}/${2001 + (idx % 5)}`, s.ville, s.faculte, s.niveau,
      settings.campagne.annee, `${s.ville}, Cameroun`, s.boursier ? 1 : 0, s.handicap ? 1 : 0, idx % 3 ? "nouveau" : "ancien",
      s.km, s.ville, s.chambre ?? null, total, JSON.stringify(ficheSeed(s, idx)), ilYA(s.jours, 8),
    )

    const pieceStatut = (i: number) => (s.statut === "Soumis" ? "En attente" : s.statut === "Refusé" && i === 2 ? "Refusé" : "Validé")
    ;["Fiche d'information en ligne signée", "Carte Nationale d'Identité", "Acte de naissance", idx % 3 ? "Reçu de préinscription (nouveaux)" : "Reçu des droits universitaires (anciens)", "02 photos 4×4"].forEach(
      (nom, i) => d.run("INSERT INTO pieces (dossier, nom, statut) VALUES (?, ?, ?)", numero, nom, pieceStatut(i)),
    )

    const ev = (jours: number, action: string, detail: string, type: string) =>
      d.run("INSERT INTO dossier_events (dossier, action, detail, type, created_at) VALUES (?, ?, ?, ?, ?)", numero, action, detail, type, ilYA(Math.max(0, jours), 11))
    ev(s.jours, "Dépôt du dossier numérique", "Dossier soumis en ligne via le portail étudiant", "soumission")
    if (s.statut !== "Soumis") {
      ev(s.jours - 3, "Pièces justificatives contrôlées", "Vérification administrative des documents", "validation")
      ev(s.jours - 5, "Dossier transmis en examen", "Transmis à la commission d'attribution", "examen")
    }
    if (decide) {
      votants.slice(0, s.compte ? 3 : 2).forEach((m, i) =>
        d.run(
          "INSERT INTO votes (dossier, session, membre, membre_role, decision, note, commentaire, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          numero, idx % 2 ? "SES-001" : "SES-002", m.nom, m.role, s.statut === "Refusé" ? "Refusé" : "Retenu",
          s.statut === "Refusé" ? 1 + (i % 2) : 4 + (i % 2), s.statut === "Refusé" ? "Non prioritaire." : s.boursier ? "Boursier, éloignement significatif." : "Dossier conforme.",
          ilYA(Math.max(0, s.jours - 8), 10 + i),
        ),
      )
      if (s.statut === "Refusé") ev(s.jours - 8, "Dossier refusé", s.refus!, "alerte")
      else ev(s.jours - 8, "Dossier retenu par la commission", "Décision collégiale à la majorité des votes", "decision")
    } else if (commission === "En délibération") {
      d.run(
        "INSERT INTO votes (dossier, session, membre, membre_role, decision, note, commentaire, created_at) VALUES (?, 'SES-003', ?, ?, 'Retenu', 3, 'À rediscuter en séance.', ?)",
        numero, votants[1].nom, votants[1].role, ilYA(0, 9),
      )
    }
    if (s.chambre) {
      const b = batiments.find((x) => x[0] === s.chambre![0])!
      ev(s.jours - 10, `Attribution de la chambre ${s.chambre}`, `${b[1]} · Bâtiment ${b[0]} · Niveau ${s.chambre[2]}`, "attribution")
      if (s.paye) {
        const ref = `TXN-${++txn}`
        const moyen = ["mtn", "orange", "mtn", "banque"][idx % 4]
        d.run(
          "INSERT INTO paiements (ref, dossier, moyen, telephone, montant, statut, motif, recu, code, created_at) VALUES (?, ?, ?, ?, ?, 'Confirmé', ?, ?, ?, ?)",
          ref, numero, moyen, moyen === "banque" ? null : `+237 6${moyen === "mtn" ? 7 : 9}0 ${10 + idx} 34 56`, s.paye, `Loyer chambre ${s.chambre}`,
          `REC-${Y}-${txn}`, `UY1-DCOU-${(txn * 7919).toString(36).toUpperCase().slice(-5)}`, ilYA(Math.max(0, s.jours - 11), 12),
        )
        ev(s.jours - 11, "Paiement reçu", `${s.paye.toLocaleString("fr-FR")} FCFA — Réf. ${ref}`, "paiement")
      }
      const rs = s.compte ? (s.prenom === "Aline" ? "Non répondu" : "En attente") : ["Validé", "Validé", "Non répondu", "En attente"][idx % 4]
      d.run(
        "INSERT INTO renouvellements (numero, dossier, statut, reinscrit, chambre_inchangee, date_reponse) VALUES (?, ?, ?, ?, ?, ?)",
        `RNV-${Y}-${++rnv}`, numero, rs, rs === "Non répondu" ? 0 : 1, rs === "Non répondu" ? null : 1, rs === "Non répondu" ? null : ilYA(2),
      )
    }
  })

  // Un paiement en attente de validation et un échec, pour le journal comptable.
  // Le dossier choisi a assez de solde restant pour absorber le versement en attente.
  const reste = d.get<{ numero: string }>(
    `SELECT d.numero FROM dossiers d
     WHERE d.chambre IS NOT NULL AND d.user_id IS NULL
       AND d.total - (SELECT COALESCE(SUM(montant), 0) FROM paiements p WHERE p.dossier = d.numero AND p.statut = 'Confirmé') >= 40000
     ORDER BY d.numero LIMIT 1`,
  ) ?? d.get<{ numero: string }>("SELECT numero FROM dossiers WHERE chambre IS NOT NULL ORDER BY numero LIMIT 1")!
  d.run("INSERT INTO paiements (ref, dossier, moyen, montant, statut, motif, recu, code, created_at) VALUES ('TXN-88990', ?, 'banque', 25000, 'En cours', 'Versement guichet déclaré', ?, 'UY1-DCOU-GX7K2', ?)", reste.numero, `REC-${Y}-88990`, ilYA(1))
  d.run("INSERT INTO paiements (ref, dossier, moyen, telephone, montant, statut, motif, recu, code, created_at) VALUES ('TXN-88991', ?, 'orange', '+237 690 00 00 00', 25000, 'Échoué', 'Solde insuffisant', ?, 'UY1-DCOU-FA1L0', ?)", reste.numero, `REC-${Y}-88991`, ilYA(2))

  // ── Boîte de notifications de l'étudiante de démonstration ──
  const aline = d.get<{ id: number }>("SELECT id FROM users WHERE matricule = '21A0457UY1'")!
  const inbox: [string, string, string, number][] = [
    ["Chambre A-204 attribuée", "Votre dossier a été retenu et la chambre A-204 (Bâtiment A, Niveau 2) vous est attribuée.", "Statut dossier", 12],
    ["Paiement confirmé", "Nous avons bien reçu votre paiement de 35 000 FCFA. Solde restant : 15 000 FCFA.", "Paiement", 11],
    ["Renouvellement ouvert", "La période de renouvellement est ouverte. Confirmez votre souhait depuis votre espace.", "Renouvellement", 1],
  ]
  for (const [titre, message, type, jours] of inbox)
    d.run("INSERT INTO inbox (user_id, titre, message, type, lu, created_at) VALUES (?, ?, ?, ?, ?, ?)", aline.id, titre, message, type, jours > 5 ? 1 : 0, ilYA(jours))

  // ── Notifications, déclencheurs ──
  notifications.forEach((n, i) =>
    d.run(
      "INSERT INTO notifications (type, canal, sujet, destinataires, taux_lecture, auteur, created_at) VALUES (?, ?, ?, ?, ?, 'Daniel Abena', ?)",
      n.type, n.canal, n.sujet.replace(/2025/g, String(Y)), n.destinataires.replace(/ \([\d\s]+\)/, ""), n.tauxLecture, ilYA(20 - i * 3, 8),
    ),
  )
  const cles = ["statut", "paiement", "rappel_solde", "renouvellement", "ticket", "piece"]
  notifAutomatiques.forEach((t, i) =>
    d.run("INSERT INTO notif_triggers (cle, evenement, canal, actif) VALUES (?, ?, ?, ?)", cles[i], t.evenement, t.canal, t.actif ? 1 : 0),
  )

  // ── Activités, associations ──
  const decalages = [12, -4, 20, -9, 6, 25]
  activites.forEach((a, i) =>
    d.run(
      "INSERT INTO activites (titre, categorie, cite, date, heure, capacite, inscrits_initiaux, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      a.titre, a.categorie, a.cite, dansJ(decalages[i]), a.heure.replace("h", ":"), a.capacite, a.inscrits, a.description,
    ),
  )
  for (const a of associations)
    d.run("INSERT INTO associations (nom, cite, membres, president, actif, description) VALUES (?, ?, ?, ?, 1, ?)", a.nom, a.cite, a.membres, a.president, a.description)

  // ── Infrastructures, tickets, planning ──
  infrastructures.forEach((i, k) =>
    d.run(
      "INSERT INTO infrastructures (nom, type, cite, etat, capacite, derniere_intervention, description) VALUES (?, ?, ?, ?, ?, ?, ?)",
      i.nom, i.type, i.cite, i.etat, i.capacite, i.derniereIntervention === "—" ? "—" : ilYA(5 + k * 4).slice(0, 10), i.description,
    ),
  )
  ;[...tickets].reverse().forEach((t, k) =>
    d.run(
      "INSERT INTO tickets (id, titre, cite, signale_par, statut, priorite, assigne_a, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      83 + k, t.titre, t.cite, t.signalePar, t.statut, t.priorite, t.assigneA, t.description, ilYA(12 - k * 2, 9),
    ),
  )
  planningMaintenance.forEach((m, k) =>
    d.run("INSERT INTO maintenances (titre, cite, date, duree, technicien, statut) VALUES (?, ?, ?, ?, ?, ?)", m.titre, m.cite, m.statut === "Terminé" ? dansJ(-6) : dansJ(8 + k * 6), m.duree, m.technicien, m.statut),
  )

  // ── Archives : références de l'ancien registre papier, fichiers non numérisés ──
  for (const a of archives)
    d.run(
      "INSERT INTO archives (id, nom, categorie, date, taille, format, auteur, annee) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      a.id, a.nom, a.categorie, a.date, a.taille, a.format, a.auteur, a.annee,
    )

  // ── Journal d'audit ──
  const journal: [number, string, string, string, string | null][] = [
    [30, "Daniel Abena", "Campagne ouverte", `Ouverture de la campagne ${settings.campagne.annee}, critères de sélection configurés`, null],
    [14, "Système", "Session clôturée", "Session SES-001 — 12/12 dossiers traités, 9 retenus, 3 refusés", "SES-001"],
    [7, "Système", "Session clôturée", "Session SES-002 — 18/18 dossiers traités, 13 retenus, 5 refusés", "SES-002"],
    [0, "Système", "Session ouverte", "Session SES-003 — quorum atteint (4/5)", "SES-003"],
  ]
  for (const [jours, acteur, action, detail, session] of journal)
    d.run("INSERT INTO audit_log (acteur, action, detail, session, created_at) VALUES (?, ?, ?, ?, ?)", acteur, action, detail, session, ilYA(jours, 8))
}
