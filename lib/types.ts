// Contrat de données partagé entre le client (stores) et le serveur (API).

export type Role = "ETUDIANT" | "SUPERADMIN" | "ADMIN" | "GESTIONNAIRE" | "COMPTABLE" | "COMMISSION" | "CONCIERGE"

export const STAFF_ROLES: Role[] = ["ADMIN", "GESTIONNAIRE", "COMPTABLE", "COMMISSION", "CONCIERGE"]

export const roleLabels: Record<Role, string> = {
  ETUDIANT: "Étudiant",
  SUPERADMIN: "Superadministrateur",
  ADMIN: "Administrateur",
  GESTIONNAIRE: "Gestionnaire dossiers",
  COMPTABLE: "Agent comptable",
  COMMISSION: "Membre de commission",
  CONCIERGE: "Concierge",
}

// ── Droits d'accès : chaque rôle ne voit que les rubriques qui le concernent ──

export type Section =
  | "apercu" | "dossiers" | "commission" | "renouvellements" | "chambres" | "paiements"
  | "infrastructures" | "notifications" | "activites" | "archives" | "parametres" | "etatsLieux" | "vieCite" | "equipe" | "historique" | "actualites" | "pilotage" | "p2"

/** Source unique des droits de lecture, appliquée par l'API et par la navigation. */
export const ACCES: Record<Section, Role[]> = {
  apercu: STAFF_ROLES,
  dossiers: ["ADMIN", "GESTIONNAIRE", "COMMISSION"],
  commission: ["ADMIN", "COMMISSION"],
  renouvellements: ["ADMIN", "GESTIONNAIRE"],
  chambres: ["ADMIN", "GESTIONNAIRE", "CONCIERGE"],
  etatsLieux: ["ADMIN", "GESTIONNAIRE", "CONCIERGE"],
  vieCite: ["ADMIN", "GESTIONNAIRE", "CONCIERGE"],
  paiements: ["ADMIN", "COMPTABLE"],
  infrastructures: ["ADMIN", "GESTIONNAIRE", "CONCIERGE"],
  notifications: ["ADMIN", "GESTIONNAIRE", "CONCIERGE"],
  activites: ["ADMIN", "GESTIONNAIRE", "CONCIERGE"],
  archives: ["ADMIN", "GESTIONNAIRE", "COMPTABLE", "COMMISSION"],
  parametres: [...STAFF_ROLES, "SUPERADMIN"],
  equipe: ["ADMIN"],
  historique: ["ADMIN", "GESTIONNAIRE", "COMMISSION", "COMPTABLE"],
  actualites: ["ADMIN", "GESTIONNAIRE", "CONCIERGE"],
  pilotage: ["ADMIN", "GESTIONNAIRE", "COMPTABLE", "COMMISSION"],
  p2: ["ADMIN", "GESTIONNAIRE", "CONCIERGE"],
}

export const peut = (role: Role | undefined, section: Section) => !!role && ACCES[section].includes(role)

/** Rôles qui instruisent les dossiers et gèrent le parc (écriture). */
export const INSTRUCTION: Role[] = ["ADMIN", "GESTIONNAIRE"]

export const ARCHIVE_CATEGORIES = ["Attribution", "Procès-verbal", "Paiement", "Correspondance", "RH", "Infrastructure"] as const

/** Catégories d'archives consultables par rôle. */
export function categoriesArchives(role: Role | undefined): string[] {
  if (role === "ADMIN" || role === "GESTIONNAIRE") return [...ARCHIVE_CATEGORIES]
  if (role === "COMPTABLE") return ["Paiement"]
  if (role === "COMMISSION") return ["Attribution", "Procès-verbal"]
  return []
}

export interface SessionUser {
  id: number
  role: Role
  nom: string
  prenom: string
  email: string
  matricule?: string
  telephone?: string
  /** Date de naissance renseignée à l'inscription, au format AAAA-MM-JJ. */
  dateNaissance?: string
  faculte?: string
  niveau?: string
  /** Code du bâtiment dont un concierge a la charge. */
  batiment?: string
  /** Double authentification TOTP activée. */
  deuxFacteurs?: boolean
  /** Le personnel en production doit terminer l'inscription TOTP avant d'accéder à l'espace DCOU. */
  enrolementMfaRequis?: boolean
  initiales: string
}

export function espaceCompte(user: Pick<SessionUser, "role" | "enrolementMfaRequis">) {
  if (user.enrolementMfaRequis) return "/dcou/parametres"
  if (user.role === "ETUDIANT") return "/etudiant"
  return user.role === "SUPERADMIN" ? "/superadmin" : "/dcou"
}

// ── Dossiers ────────────────────────────────────────────────

export type DossierStatut = "Soumis" | "En examen" | "Retenu" | "Attribué" | "Refusé"
export type PieceStatut = "Validé" | "En attente" | "Refusé"

export interface DossierPiece {
  nom: string
  statut: PieceStatut
  fichier?: string
  fileId?: string
}

export interface DossierEvent {
  action: string
  date: string
  heure?: string
  detail?: string
  type?: string
}

export interface DossierChambre {
  numero: string
  cite: string
  batiment: string
  niveau: string
  capacite?: number
}

/** Rubriques de la fiche de logement officielle qui ne figurent pas déjà sur le dossier. */
export interface FicheLogementData {
  sexe: "MASCULIN" | "FÉMININ"
  residenceActuelle: string
  nationalite: string
  regionOrigine: string
  departementOrigine: string
  filiere: string
  classeReprise: string
  dejaHabite: boolean
  premiereAnnee: string
  derniereAnnee: string
  nomPere: string
  professionPere: string
  nomMere: string
  professionMere: string
  correspondant: string
  telephoneCorrespondant: string
  villeCorrespondant: string
  sport: boolean
  art: boolean
  /** Date d'acceptation en ligne de l'engagement (renseignée par le serveur). */
  engagementLe?: string
}

/** Les dix régions du Cameroun et leurs 58 départements. */
export const DEPARTEMENTS: Record<string, string[]> = {
  Adamaoua: ["Djérem", "Faro-et-Déo", "Mayo-Banyo", "Mbéré", "Vina"],
  Centre: ["Haute-Sanaga", "Lekié", "Mbam-et-Inoubou", "Mbam-et-Kim", "Méfou-et-Afamba", "Méfou-et-Akono", "Mfoundi", "Nyong-et-Kéllé", "Nyong-et-Mfoumou", "Nyong-et-So'o"],
  Est: ["Boumba-et-Ngoko", "Haut-Nyong", "Kadey", "Lom-et-Djérem"],
  "Extrême-Nord": ["Diamaré", "Logone-et-Chari", "Mayo-Danay", "Mayo-Kani", "Mayo-Sava", "Mayo-Tsanaga"],
  Littoral: ["Moungo", "Nkam", "Sanaga-Maritime", "Wouri"],
  Nord: ["Bénoué", "Faro", "Mayo-Louti", "Mayo-Rey"],
  "Nord-Ouest": ["Boyo", "Bui", "Donga-Mantung", "Menchum", "Mezam", "Momo", "Ngo-Ketunjia"],
  Ouest: ["Bamboutos", "Haut-Nkam", "Hauts-Plateaux", "Koung-Khi", "Menoua", "Mifi", "Ndé", "Noun"],
  Sud: ["Dja-et-Lobo", "Mvila", "Océan", "Vallée-du-Ntem"],
  "Sud-Ouest": ["Fako", "Koupé-Manengouba", "Lebialem", "Manyu", "Meme", "Ndian"],
}
export const REGIONS = Object.keys(DEPARTEMENTS)

/** Caution comprise dans le montant annuel dû pour une chambre. */
export const CAUTION = 10000

/** Points du Règlement Intérieur repris sur la fiche de logement, après la clause de loyer. */
export const engagements = [
  "à libérer obligatoirement ma chambre au plus tard le 31 juillet de l'année académique en cours ;",
  "à ne pas changer délibérément de chambre ;",
  "à ne pas céder ma chambre à une autre personne ;",
  "à n'héberger personne dans ma chambre ;",
  "à ne pas déplacer le matériel d'une chambre à une autre (lit, matelas, table, chaise, banc, miroir, etc.) sans autorisation préalable de la Division des Logements ;",
  "à conserver ma chambre en bon état en évitant de planter les clous ou crochets aux murs et d'y coller des affiches ;",
  "à réparer à mes frais toutes les dégradations dues à ma négligence ;",
  "à assurer la propreté des lieux communs (couloirs, WC, escaliers, cours, etc.) suivant un planning établi ;",
  "à ne pas jeter les ordures par la fenêtre, mais les déposer dans les poubelles affectées à cet effet ;",
  "à prendre part aux travaux d'investissement humain dans le cadre de la campagne « CAMPUS PROPRE » ;",
  "à ne pas être responsable des visites intempestives, des bruits, des agressions et du vol à la Cité ;",
  "à ne mettre aucune affiche à la Cité Universitaire sans une autorisation préalable du Directeur du Centre des Œuvres Universitaires ;",
  "à ne tenir aucune réunion politique ou religieuse dans ma chambre ;",
  "à ne pas planter les clous sur les murs de la chambre ;",
  "à ne pas refaire la peinture de la chambre ;",
]

export interface DossierRecord {
  numero: string
  nom: string
  prenom?: string
  matricule: string
  initiales: string
  /** Photo d'identité jointe au dossier (identifiant de fichier), si c'est une image. */
  photoId?: string
  cite: string
  typeChambre: string
  date: string
  statut: DossierStatut
  score?: number
  telephone?: string
  email?: string
  dateNaissance?: string
  lieuNaissance?: string
  faculte?: string
  niveau?: string
  anneeAcademique?: string
  adresseFamille?: string
  boursier?: boolean
  handicap?: boolean
  typeEtudiant?: "ancien" | "nouveau"
  /** Numéro d'ordre de la demande, imprimé sur la fiche de logement. */
  ordre?: number
  fiche?: FicheLogementData
  pieces: DossierPiece[]
  historique: DossierEvent[]
  chambre?: DossierChambre
  paiement?: { total: number; paye: number; echeance: string; devise?: string }
  recours?: RecoursItem
}

export interface RecoursItem {
  id: number
  dossier: string
  nom: string
  motif: string
  statut: "Déposé" | "Accepté" | "Rejeté"
  reponse?: string
  date: string
}

export interface OcrExtraction {
  nom: string
  prenom: string
  dateNaissance: string
  lieuNaissance: string
  telephone: string
  email: string
  matricule: string
  faculte: string
  niveau: string
  anneeAcademique: string
  adresseFamille: string
  boursier: boolean
  confidence: number // 0 = pré-remplissage depuis le compte, pas de lecture du document
}

/** Facultés et grandes écoles de l'Université de Yaoundé I (liste par défaut, modifiable par l'administrateur). */
export const ETABLISSEMENTS_UY1 = [
  "Faculté des Arts, Lettres et Sciences Humaines",
  "Faculté des Sciences",
  "Faculté de Médecine et des Sciences Biomédicales",
  "Faculté des Sciences de l'Éducation",
  "École Nationale Supérieure Polytechnique de Yaoundé",
  "École Normale Supérieure de Yaoundé",
  "École Normale Supérieure d'Enseignement Technique d'Ebolowa",
  "Institut Universitaire de Technologie du Bois de Mbalmayo",
  "Centre de Biotechnologie",
]

/** Informations de campagne visibles par tout utilisateur connecté. */
export interface CampagneInfo {
  etablissements: string[]
  /** L'administrateur choisit d'afficher ou non la maquette 3D du campus. */
  maquette3d: boolean
  validationOcr: boolean
  paiementMomo: boolean
  annee: string
  depotOuvert: boolean
  dateDebut: string
  dateFin: string
  /** Âge minimum révolu pour demander une chambre en cité. */
  ageMin: number
  /** Âge maximum révolu pour demander une chambre en cité. */
  ageMax: number
  tarifs: { Commune: number; Individuelle: number }
  cites: { nom: string; batiments: string[]; places: number }[]
}

// ── Chambres ────────────────────────────────────────────────

export type ChambreStatut = "Disponible" | "Complète" | "Maintenance"

export interface ChambreItem {
  numero: string
  cite: string
  batiment: string
  bloc: string
  type: string
  capacite: number
  occupee: number
  statut: ChambreStatut
  occupants: { nom: string; dossier: string; matricule: string; telephone?: string; aJour: boolean; photoId?: string }[]
}

export interface BatimentItem {
  code: string
  nom: string
  cite: string
  niveaux: number
  type: string
  concierge: string
  total: number
  occupe: number
}

export interface ChambresData {
  /** Toutes les cités, y compris celles qui n'ont pas encore de bâtiment. */
  cites: string[]
  batiments: BatimentItem[]
  chambres: ChambreItem[]
}

// ── Paiements ───────────────────────────────────────────────

export type PaymentMethod = "mtn" | "orange" | "banque"
export type PaymentStatus = "Confirmé" | "En cours" | "Échoué"

export interface TransactionRecord {
  id: string
  ref: string
  nom: string
  matricule: string
  initiales: string
  /** Photo d'identité jointe au dossier (identifiant de fichier), si c'est une image. */
  photoId?: string
  moyen: string
  moyenId: PaymentMethod
  telephone?: string
  montant: number
  date: string
  heure: string
  statut: PaymentStatus
  motif: string
  chambre?: string
  recuNumero: string
  codeValidation: string
}

export interface StudentPaymentProfile {
  dossierNumero: string | null
  montantTotal: number
  montantPaye: number
  soldeRestant: number
  echeance: string
  chambreNumero: string
  chambreCite: string
}

export interface PaymentStoreState {
  transactions: TransactionRecord[]
  studentProfile: StudentPaymentProfile
}

export interface PvVoteLigne {
  membre: string
  role: string
  decision: string
  note: number
  commentaire: string
}

export interface PvDossierLigne {
  numero: string
  nom: string
  matricule: string
  faculte: string
  score: number
  statut: string
  chambre: string | null
  votes: PvVoteLigne[]
}

export interface PvDonnees {
  type: "PV"
  session: {
    id: string
    titre: string
    date: string
    heure: string
    statut: string
    quorum: boolean
    membresPresents: number
    membresTotaux: number
  }
  membres: { nom: string; role: string; presence: string }[]
  dossiers: PvDossierLigne[]
}

export interface PvDocumentSigne {
  code: string
  signature: string
  verificationUrl: string
  created_at: string
  donnees: PvDonnees
}

export interface RecuVerification {
  valide: boolean
  type?: "RECU" | "PV"
  code?: string
  signature?: string
  verificationUrl?: string
  signeLe?: string
  recuNumero?: string
  montant?: number
  date?: string
}

// ── Commission ──────────────────────────────────────────────

export type SessionStatut = "Programmée" | "En cours" | "Clôturée" | "Annulée"

export interface CommissionVote {
  id: string
  membreNom: string
  membreRole: string
  decision: "Retenu" | "Refusé"
  note: number
  commentaire?: string
  date: string
  heure: string
}

export interface CommissionDossierItem {
  numero: string
  nom: string
  matricule: string
  initiales: string
  /** Photo d'identité jointe au dossier (identifiant de fichier), si c'est une image. */
  photoId?: string
  faculte: string
  niveau?: string
  boursier: boolean
  distance: string
  distanceKm?: number
  handicap?: boolean
  situationSociale?: string
  note: number // score calculé sur 100
  statut: "À examiner" | "En délibération" | "Retenu" | "Refusé"
  votes: CommissionVote[]
  chambreProposee?: string
}

export interface CommissionMembreItem {
  id: string
  nom: string
  role: string
  initiales: string
  presence: "Présent" | "Absent" | "En retard"
  signatureElectronique?: string
  /** Vrai pour le membre rattaché au compte actuellement connecté. */
  estMoi?: boolean
}

export type CritereCle = "boursier" | "distance" | "annee" | "social" | "academique"

export interface CommissionCritereItem {
  id: string
  cle?: CritereCle
  critere: string
  poids: number // pourcentage (0-100)
  actif: boolean
  description?: string
}

export interface CommissionSessionItem {
  id: string
  titre: string
  date: string
  heure: string
  statut: SessionStatut
  dossiersPrevus: number
  dossiersTraites: number
  retenus: number
  refuses: number
  membresPresents: number
  membresTotaux: number
  quorum: boolean
}

export interface AuditLogItem {
  id: string
  date: string
  heure: string
  acteur: string
  action: string
  detail: string
  session: string
}

export interface CommissionState {
  activeSessionId: string
  sessions: CommissionSessionItem[]
  dossiers: CommissionDossierItem[]
  membres: CommissionMembreItem[]
  criteres: CommissionCritereItem[]
  auditLogs: AuditLogItem[]
}

// ── Renouvellements ─────────────────────────────────────────

export type RenouvellementStatut = "Validé" | "En attente" | "Non répondu" | "Refusé" | "Libéré"

export interface RenouvellementItem {
  numero: string
  nom: string
  matricule: string
  initiales: string
  /** Photo d'identité jointe au dossier (identifiant de fichier), si c'est une image. */
  photoId?: string
  chambre: string
  cite: string
  statut: RenouvellementStatut
  dateReponse: string
  detteLoyer: boolean
  reinscrit: boolean
  relances: number
}

export interface RenouvellementsData {
  periode: string
  dateLimite: string
  items: RenouvellementItem[]
  // Renseigné pour un étudiant : sa propre situation (null s'il n'a pas de chambre)
  mien: (RenouvellementItem & { eligible: boolean; soldeRestant: number }) | null
}

// ── Notifications ───────────────────────────────────────────

export type NotifCanal = "SMS" | "Email" | "SMS + Email"

export interface NotificationItem {
  id: string
  type: string
  canal: NotifCanal
  sujet: string
  message?: string
  destinataires: string
  envoiDate: string
  tauxLecture: number
  statut: string
}

export interface TriggerItem {
  id: number
  evenement: string
  canal: string
  actif: boolean
}

export interface NotificationsData {
  notifications: NotificationItem[]
  triggers: TriggerItem[]
  cibles: string[]
}

export interface InboxItem {
  id: number
  titre: string
  message: string
  type: string
  lu: boolean
  date: string
}

// ── Activités ───────────────────────────────────────────────

export interface ActiviteItem {
  id: string
  titre: string
  categorie: string
  cite: string
  date: string
  heure: string
  capacite: number
  inscrits: number
  statut: string
  description: string
  inscrit: boolean
}

export interface AssociationItem {
  nom: string
  cite: string
  membres: number
  president: string
  actif: boolean
  description: string
}

export interface ActivitesData {
  activites: ActiviteItem[]
  associations: AssociationItem[]
}

// ── Infrastructures ─────────────────────────────────────────

export type TicketStatut = "Signalé" | "Assigné" | "En cours" | "Résolu" | "Fermé"

export interface TicketItem {
  id: string
  titre: string
  cite: string
  infra?: string
  signalePar: string
  dateSignalement: string
  statut: TicketStatut
  priorite: string
  assigneA: string
  description: string
  photoId?: string
}

export interface InfraItem {
  id: string
  nom: string
  type: string
  cite: string
  etat: string
  capacite: string
  derniereIntervention: string
  description: string
}

export interface MaintenanceItem {
  id: string
  titre: string
  cite: string
  date: string
  duree: string
  technicien: string
  statut: string
}

export interface InfraData {
  tickets: TicketItem[]
  infrastructures: InfraItem[]
  planning: MaintenanceItem[]
  /** Personnes pouvant être désignées sur un ticket (vide si l'utilisateur ne gère pas les tickets). */
  intervenants: string[]
}

// ── Archives ────────────────────────────────────────────────

export interface ArchiveItem {
  id: string
  nom: string
  categorie: string
  date: string
  taille: string
  format: string
  auteur: string
  annee: string
  fileId?: string
}

// ── Paramètres, équipe, audit, tableau de bord ──────────────

export interface Parametres {
  campagne: {
    annee: string
    depotOuvert: boolean
    dateDebut: string
    dateFin: string
    echeancePaiement: string
    ageMin: number
    ageMax: number
  }
  tarifs: { Commune: number; Individuelle: number }
  options: { paiementMomo: boolean; validationOcr: boolean; notificationsSms: boolean; maquette3d: boolean }
  /** Facultés et écoles proposées dans la demande de chambre. */
  etablissements: string[]
}

export interface EquipeMembre {
  id: number
  nom: string
  role: Role
  email: string
  initiales: string
  actif: boolean
  batiment?: string
}

export interface AuditItem {
  id: number
  date: string
  heure: string
  acteur: string
  action: string
  detail: string
}

/** Tableau de bord composé par le serveur selon le rôle de l'utilisateur. */
export interface DashboardData {
  titre: string
  sousTitre: string
  kpis: { label: string; valeur: string; evolution: string; tendance: "up" | "down" | "neutral" }[]
  alertes: { cle: "tickets" | "recours" | "paiements" | "renouvellements"; label: string; valeur: number; href: string }[]
  recents: {
    titre: string
    lien?: { label: string; href: string }
    items: { id: string; nom: string; detail: string; statut: string; initiales: string; href: string; photoId?: string }[]
  }
  repartition: { titre: string; unite: string; lignes: { label: string; valeur: number; total: number }[] }
}

// ── États des lieux ────────────────────────────────────────

export const ELEMENTS_ETAT_DES_LIEUX = [
  { cle: "lit", label: "Lit et sommier" },
  { cle: "matelas", label: "Matelas" },
  { cle: "table", label: "Table" },
  { cle: "chaise", label: "Chaise" },
  { cle: "armoire", label: "Armoire" },
  { cle: "ventilateur", label: "Ventilateur" },
  { cle: "ampoules", label: "Ampoules / éclairage" },
  { cle: "prises", label: "Prises électriques" },
  { cle: "robinet", label: "Robinet" },
  { cle: "douche_wc", label: "Douche / WC" },
  { cle: "porte", label: "Porte et serrure" },
  { cle: "fenetre", label: "Fenêtre / vitres" },
  { cle: "sol", label: "Sol" },
  { cle: "murs", label: "Murs et plafond" },
  { cle: "cle", label: "Clé de la chambre" },
] as const

export type EtatElementNiveau = "Bon" | "Usé" | "Endommagé" | "Manquant"

export interface EtatElement {
  cle: string
  label: string
  etat: EtatElementNiveau
  commentaire?: string
}

export type EtatDesLieuxType = "Entrée" | "Sortie"
export type EtatDesLieuxStatut = "Brouillon" | "En attente de signature" | "Signé" | "Contesté"

export interface EtatDesLieuxItem {
  id: string
  dossier: string
  etudiant: string
  matricule: string
  chambre: string
  batiment: string
  cite: string
  type: EtatDesLieuxType
  statut: EtatDesLieuxStatut
  elements: EtatElement[]
  observations: string
  compteurEau?: string
  compteurElectricite?: string
  cautionRetention: number
  effectuePar?: string
  signeEtudiantLe?: string
  signeAgentLe?: string
  createdAt: string
}

export interface EtatDesLieuxCandidat {
  numero: string
  etudiant: string
  matricule: string
  chambre: string
  batiment: string
}

export interface EtatsDesLieuxData {
  items: EtatDesLieuxItem[]
  candidats: EtatDesLieuxCandidat[]
}

// ── Vie de la cité : délégations et nettoyage ─────────────

export type MandatRole = "DELEGUE_BATIMENT" | "CHEF_PALIER"

export const mandatLabels: Record<MandatRole, string> = {
  DELEGUE_BATIMENT: "Délégué de bâtiment",
  CHEF_PALIER: "Chef de palier",
}

export interface MandatItem {
  id: string
  userId: number
  etudiant: string
  matricule: string
  role: MandatRole
  batiment: string
  niveau: number
  nommePar?: string
  createdAt: string
}

export type NettoyageStatut = "À faire" | "Présent" | "Absent" | "Excusé"

export interface NettoyageParticipant {
  id: string
  userId: number
  etudiant: string
  matricule: string
  chambre: string
  statut: NettoyageStatut
  justification?: string
  signeLe?: string
}

export interface NettoyagePlanningItem {
  id: string
  batiment: string
  date: string
  jour: "Samedi" | "Dimanche"
  zone: string
  statut: "Planifié" | "Terminé" | "Annulé"
  notes: string
  organisateur?: string
  participants: NettoyageParticipant[]
  createdAt: string
}

export interface AnnonceCiteItem {
  id: string
  batiment: string
  niveau: number
  titre: string
  message: string
  auteur: string
  createdAt: string
}

export interface VieCiteResident {
  userId: number
  etudiant: string
  matricule: string
  chambre: string
  batiment: string
  niveau: number
  mandat?: MandatRole
}

export interface VieCiteData {
  mesMandats: MandatItem[]
  mandats: MandatItem[]
  plannings: NettoyagePlanningItem[]
  annonces: AnnonceCiteItem[]
  residents: VieCiteResident[]
  batiments: { code: string; nom: string; niveaux: number }[]
  peutNommer: boolean
  peutGerer: boolean
  batiment?: string
  niveaux: number
}

// ── Historique par campagne ───────────────────────────────

export interface HistoriqueDossier {
  numero: string
  etudiant: string
  matricule: string
  chambre: string | null
  statut: string
  total: number
  paye: number
  createdAt: string
}

export interface HistoriqueData {
  annees: string[]
  annee: string
  statistiques: {
    dossiers: number
    parStatut: { label: string; valeur: number }[]
    paiements: number
    montantPaye: number
    renouvellements: number
    sessions: number
  }
  dossiers: HistoriqueDossier[]
}

// ── Actualités ────────────────────────────────────────────

export const ACTUALITE_CATEGORIES = ["Site", "Cité", "Activité", "Administration", "Sécurité"] as const
export type ActualiteCategorie = (typeof ACTUALITE_CATEGORIES)[number]

export interface ActualiteItem {
  id: string
  titre: string
  resume: string
  contenu: string
  categorie: ActualiteCategorie
  batiment?: string
  auteur: string
  publie: boolean
  datePublication: string
}

export interface ActualitesGestion {
  items: ActualiteItem[]
  batiments: { code: string; nom: string }[]
}

// ── Pilotage administratif (P1) ────────────────────────────

export interface PilotageKpi {
  label: string
  valeur: string
  detail?: string
}

export interface PilotageDecisionnel {
  annees: string[]
  annee: string
  batiment: string
  batiments: { code: string; nom: string }[]
  kpis: PilotageKpi[]
  repartition: { label: string; valeur: number }[]
  recettesMensuelles: { mois: string; montant: number }[]
  occupationBatiments: { code: string; occupe: number; total: number }[]
}

export interface RapportData {
  titre: string
  entetes: string[]
  lignes: string[][]
  genereLe: string
}

export interface ChargeItem {
  id: string
  dossier: string
  type: string
  libelle: string
  montant: number
  statut: string
  echeance?: string
  reference?: string
  createdAt: string
}

export interface GrandLivreData {
  dossier: string
  etudiant: string
  matricule: string
  chambre?: string
  totalDu: number
  totalPaye: number
  solde: number
  charges: ChargeItem[]
  paiements: { ref: string; montant: number; statut: string; moyen: string; recu: string; date: string; providerRef?: string }[]
  echeancier: { echeance: string; montant: number; statut: string }[]
}

export interface CleItem {
  id: string
  dossier: string
  etudiant: string
  chambre?: string
  numeroCle: string
  type: string
  remiseLe?: string
  restitutionLe?: string
  etat: string
  caution: number
}

export interface MaintenanceSlaItem {
  id: string
  titre: string
  cite: string
  priorite: string
  statut: string
  assigneA: string
  slaCible?: string
  enRetard: boolean
  satisfaction?: number
  satisfactionCommentaire?: string
  creeLe: string
  resoluLe?: string
}

export interface ModeleMessageItem {
  id: string
  nom: string
  canal: string
  sujet: string
  message: string
}

export interface AccesDonneeItem {
  id: string
  acteur: string
  action: string
  ressource: string
  reference?: string
  createdAt: string
}

export interface SecuriteData {
  permissions: { section: string; roles: string[] }[]
  acces: AccesDonneeItem[]
  conservation: { annees: number; eligibles: number }
}

export interface AuditDonnees {
  items: AuditItem[]
  acteurs: string[]
  actions: string[]
}

// ── Services P2 ──────────────────────────────────────────

export interface DocumentCoffreItem {
  id: string
  dossier: string
  etudiant: string
  nom: string
  type: string
  version: number
  statut: string
  fileId?: string
  signature?: string
  signePar?: string
  signeLe?: string
  createdAt: string
}

export interface VisiteurItem {
  id: string
  nom: string
  telephone?: string
  motif: string
  dossier?: string
  badge?: string
  entreeLe: string
  sortieLe?: string
}

export interface ColisItem {
  id: string
  dossier?: string
  description: string
  recuLe: string
  retireLe?: string
  retirePar?: string
}

export interface RendezVousItem {
  id: string
  dossier?: string
  motif: string
  date: string
  heure: string
  statut: string
}

export interface AttenteItem {
  numero: string
  etudiant: string
  matricule: string
  score: number
  rangLoterie?: number
  typeChambre: string
  cite: string
  chambre?: string
}

export interface ColocationItem {
  id: string
  dossier: string
  etudiant: string
  matricule: string
  camaradeMatricule: string
  message: string
  statut: string
  createdAt: string
}

export interface IncidentItem {
  id: string
  dossier?: string
  etudiant?: string
  type: string
  gravite: string
  description: string
  statut: string
  suivi?: string
  createdAt: string
}

export interface ActifItem {
  id: string
  batiment?: string
  chambre?: string
  nom: string
  categorie: string
  numeroSerie?: string
  etat: string
  valeur: number
  dateAcquisition?: string
  garantieFin?: string
  statut: string
  notes?: string
}

export interface BesoinSpecifiqueItem {
  id: string
  dossier?: string
  etudiant: string
  type: string
  description: string
  contactUrgence?: string
  statut: string
  createdAt: string
}
