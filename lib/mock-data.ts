// Données fictives pour le prototype DCOU Digital Platform — UY1

export const student = {
  nom: "Mballa Nguema",
  prenom: "Aline",
  matricule: "21A0457UY1",
  faculte: "Faculté des Sciences",
  niveau: "Licence 3",
  initiales: "AM",
}

export type DossierStatut = "Soumis" | "En examen" | "Retenu" | "Attribué" | "Actif"

export const dossier = {
  numero: "DCOU-2025-04872",
  statutActuel: "Attribué" as DossierStatut,
  dateDepot: "12 sept. 2025",
  etapes: [
    { label: "Soumis", date: "12 sept.", done: true },
    { label: "En examen", date: "18 sept.", done: true },
    { label: "Retenu", date: "26 sept.", done: true },
    { label: "Attribué", date: "02 oct.", done: true },
    { label: "Actif", date: "—", done: false },
  ],
  pieces: [
    { nom: "Carte Nationale d'Identité", statut: "Validé" },
    { nom: "Acte de naissance", statut: "Validé" },
    { nom: "Reçu de préinscription", statut: "Validé" },
    { nom: "Photo d'identité", statut: "En attente" },
  ],
}

export const chambre = {
  cite: "Bâtiment A",
  bloc: "Niveau 2",
  numero: "A-214",
  capacite: 2,
  etage: "2e étage",
}

export const paiement = {
  montantTotal: 60000,
  montantPaye: 35000,
  echeance: "30 oct. 2025",
  devise: "FCFA",
  historique: [
    { date: "02 oct. 2025", montant: 35000, moyen: "MTN Mobile Money", statut: "Confirmé" },
    { date: "—", montant: 25000, moyen: "Solde restant", statut: "À régler" },
  ],
}

// --- Données DCOU (administration) ---

export const kpis = [
  { label: "Dossiers en ligne", valeur: "92%", evolution: "+12 pts", tendance: "up" as const },
  { label: "Délai moyen", valeur: "4,2 j", evolution: "-3 sem.", tendance: "up" as const },
  { label: "Paiements Mobile Money", valeur: "74%", evolution: "+74 pts", tendance: "up" as const },
  { label: "Chambres occupées", valeur: "1 248", evolution: "/ 1 460", tendance: "neutral" as const },
]

export const dossiersRecents = [
  { numero: "DCOU-2025-04872", nom: "Aline Mballa", cite: "Bâtiment A", statut: "Attribué", initiales: "AM" },
  { numero: "DCOU-2025-04871", nom: "Junior Fotso", cite: "Bâtiment D", statut: "En examen", initiales: "JF" },
  { numero: "DCOU-2025-04870", nom: "Carine Ekani", cite: "Bâtiment A", statut: "Retenu", initiales: "CE" },
  { numero: "DCOU-2025-04869", nom: "Boris Atangana", cite: "Bâtiment D", statut: "Refusé", initiales: "BA" },
  { numero: "DCOU-2025-04868", nom: "Sandra Bilon", cite: "Bâtiment G", statut: "Soumis", initiales: "SB" },
]

export const occupationCites = [
  { cite: "Bâtiment A", occupe: 412, total: 480 },
  { cite: "Bâtiment D", occupe: 530, total: 600 },
  { cite: "Bâtiment G", occupe: 306, total: 380 },
]

// --- Page Dossiers ---

export const dossiersComplets = [
  { numero: "DCOU-2025-04872", nom: "Aline Mballa", matricule: "21A0457UY1", cite: "Bâtiment A", date: "12 sept.", statut: "Attribué", initiales: "AM" },
  { numero: "DCOU-2025-04871", nom: "Junior Fotso", matricule: "22B1180UY1", cite: "Bâtiment D", date: "13 sept.", statut: "En examen", initiales: "JF" },
  { numero: "DCOU-2025-04870", nom: "Carine Ekani", matricule: "21C0902UY1", cite: "Bâtiment A", date: "13 sept.", statut: "Retenu", initiales: "CE" },
  { numero: "DCOU-2025-04869", nom: "Boris Atangana", matricule: "23A0044UY1", cite: "Bâtiment D", date: "14 sept.", statut: "Refusé", initiales: "BA" },
  { numero: "DCOU-2025-04868", nom: "Sandra Bilon", matricule: "22A0731UY1", cite: "Bâtiment G", date: "15 sept.", statut: "Soumis", initiales: "SB" },
  { numero: "DCOU-2025-04867", nom: "Yves Ndzana", matricule: "21B0556UY1", cite: "Bâtiment G", date: "15 sept.", statut: "Attribué", initiales: "YN" },
  { numero: "DCOU-2025-04866", nom: "Larissa Manga", matricule: "23C0218UY1", cite: "Bâtiment A", date: "16 sept.", statut: "En examen", initiales: "LM" },
  { numero: "DCOU-2025-04865", nom: "Cédric Owona", matricule: "22B0489UY1", cite: "Bâtiment D", date: "16 sept.", statut: "Soumis", initiales: "CO" },
]

export const dossierFiltres = [
  { label: "Tous", valeur: 4872 },
  { label: "Soumis", valeur: 612 },
  { label: "En examen", valeur: 348 },
  { label: "Attribués", valeur: 1248 },
]

// --- Page Bâtiments & chambres ---

export const citesDetail = [
  {
    nom: "Bâtiment A",
    occupe: 412,
    total: 480,
    blocs: [
      { bloc: "Niveau 1", occupe: 138, total: 160 },
      { bloc: "Niveau 2", occupe: 142, total: 160 },
      { bloc: "Niveau 3", occupe: 132, total: 160 },
    ],
  },
  {
    nom: "Bâtiment D",
    occupe: 530,
    total: 600,
    blocs: [
      { bloc: "Niveau 1", occupe: 178, total: 200 },
      { bloc: "Niveau 2", occupe: 190, total: 200 },
      { bloc: "Niveau 3", occupe: 162, total: 200 },
    ],
  },
  {
    nom: "Bâtiment G",
    occupe: 306,
    total: 380,
    blocs: [
      { bloc: "Niveau 1", occupe: 156, total: 190 },
      { bloc: "Niveau 2", occupe: 150, total: 190 },
    ],
  },
]

export const chambresRegistre = [
  { numero: "A-214", cite: "Bâtiment A", bloc: "Niveau 2", capacite: 2, occupee: 2, statut: "Complète" },
  { numero: "A-215", cite: "Bâtiment A", bloc: "Niveau 2", capacite: 2, occupee: 1, statut: "Disponible" },
  { numero: "D-108", cite: "Bâtiment D", bloc: "Niveau 1", capacite: 3, occupee: 3, statut: "Complète" },
  { numero: "D-042", cite: "Bâtiment D", bloc: "Niveau 1", capacite: 3, occupee: 0, statut: "Maintenance" },
  { numero: "G-019", cite: "Bâtiment G", bloc: "Niveau 1", capacite: 2, occupee: 1, statut: "Disponible" },
  { numero: "G-077", cite: "Bâtiment G", bloc: "Niveau 2", capacite: 2, occupee: 2, statut: "Complète" },
]

// --- Page Paiements (administration) ---

export const paiementsStats = [
  { label: "Encaissé ce mois", valeur: "32,4 M", unite: "FCFA", tendance: "up" as const, evolution: "+18%" },
  { label: "Mobile Money", valeur: "74%", unite: "des paiements", tendance: "up" as const, evolution: "+74 pts" },
  { label: "En attente", valeur: "4,1 M", unite: "FCFA", tendance: "neutral" as const, evolution: "212 dossiers" },
  { label: "Taux de recouvrement", valeur: "88%", unite: "à échéance", tendance: "up" as const, evolution: "+6 pts" },
]

export const transactions = [
  { ref: "TXN-88921", nom: "Aline Mballa", moyen: "MTN Mobile Money", montant: 35000, date: "02 oct. 2025", statut: "Confirmé", initiales: "AM" },
  { ref: "TXN-88920", nom: "Yves Ndzana", moyen: "Orange Money", montant: 60000, date: "02 oct. 2025", statut: "Confirmé", initiales: "YN" },
  { ref: "TXN-88919", nom: "Larissa Manga", moyen: "MTN Mobile Money", montant: 30000, date: "01 oct. 2025", statut: "En cours", initiales: "LM" },
  { ref: "TXN-88918", nom: "Cédric Owona", moyen: "Virement bancaire", montant: 60000, date: "01 oct. 2025", statut: "Échoué", initiales: "CO" },
  { ref: "TXN-88917", nom: "Carine Ekani", moyen: "Orange Money", montant: 35000, date: "30 sept. 2025", statut: "Confirmé", initiales: "CE" },
]

export const moyensPaiement = [
  { moyen: "MTN Mobile Money", part: 48 },
  { moyen: "Orange Money", part: 26 },
  { moyen: "Virement bancaire", part: 18 },
  { moyen: "Espèces (guichet)", part: 8 },
]

// --- Page Paramètres ---

export const adminProfil = {
  nom: "Daniel Abena",
  role: "Administrateur DCOU",
  email: "d.abena@dcou.uy1.cm",
  initiales: "AD",
}

export const parametresGeneraux = [
  { titre: "Campagne d'attribution 2025", description: "Période de dépôt des dossiers en ligne", actif: true },
  { titre: "Paiement Mobile Money", description: "MTN MoMo & Orange Money activés", actif: true },
  { titre: "Validation automatique des pièces", description: "Pré-contrôle OCR des justificatifs", actif: false },
  { titre: "Notifications SMS", description: "Alertes de statut envoyées aux étudiants", actif: true },
]

export const equipeMembres = [
  { nom: "Daniel Abena", role: "Administrateur", email: "d.abena@dcou.uy1.cm", initiales: "DA" },
  { nom: "Pauline Nkolo", role: "Gestionnaire dossiers", email: "p.nkolo@dcou.uy1.cm", initiales: "PN" },
  { nom: "Hervé Tchami", role: "Agent comptable", email: "h.tchami@dcou.uy1.cm", initiales: "HT" },
]

// --- Détail d'un dossier ---

export type DossierDetail = {
  numero: string
  nom: string
  matricule: string
  cite: string
  date: string
  statut: string
  initiales: string
  telephone: string
  email: string
  dateNaissance: string
  faculte: string
  niveau: string
  anneeAcademique: string
  typeChambre: "Individuelle" | "Commune"
  chambre: { cite: string; batiment: string; niveau: string; numero: string } | null
  pieces: { nom: string; statut: "Validé" | "En attente" | "Refusé" }[]
  paiement: { total: number; paye: number; echeance: string }
  historique: { date: string; action: string }[]
}

const detailOverrides: Record<string, Partial<DossierDetail>> = {
  "DCOU-2025-04872": {
    telephone: "+237 6 90 12 34 56",
    email: "aline.mballa@facsciences.uy1.cm",
    dateNaissance: "14 mars 2003",
    faculte: "Faculté des Sciences",
    niveau: "Licence 3",
    typeChambre: "Commune",
    chambre: { cite: "Ancienne Cité Universitaire", batiment: "Bâtiment C", niveau: "Niveau 2", numero: "C-214" },
    pieces: [
      { nom: "Carte Nationale d'Identité", statut: "Validé" },
      { nom: "Acte de naissance", statut: "Validé" },
      { nom: "Reçu de préinscription", statut: "Validé" },
      { nom: "Photo d'identité", statut: "Validé" },
    ],
    paiement: { total: 60000, paye: 35000, echeance: "30 oct. 2025" },
    historique: [
      { date: "02 oct. 2025", action: "Chambre C-214 attribuée par P. Nkolo" },
      { date: "26 sept. 2025", action: "Dossier retenu après examen" },
      { date: "18 sept. 2025", action: "Pièces justificatives validées" },
      { date: "12 sept. 2025", action: "Dossier soumis en ligne" },
    ],
  },
  "DCOU-2025-04869": {
    telephone: "+237 6 77 88 99 00",
    email: "boris.atangana@fseg.uy1.cm",
    faculte: "Faculté des Sciences Économiques",
    niveau: "Master 1",
    typeChambre: "Individuelle",
    chambre: null,
    pieces: [
      { nom: "Carte Nationale d'Identité", statut: "Validé" },
      { nom: "Acte de naissance", statut: "Refusé" },
      { nom: "Reçu de préinscription", statut: "En attente" },
      { nom: "Photo d'identité", statut: "Validé" },
    ],
    paiement: { total: 60000, paye: 0, echeance: "—" },
    historique: [
      { date: "20 sept. 2025", action: "Dossier refusé — acte de naissance non conforme" },
      { date: "14 sept. 2025", action: "Dossier soumis en ligne" },
    ],
  },
}

export function getDossierDetail(numero: string): DossierDetail | null {
  const base = dossiersComplets.find((d) => d.numero === numero)
  if (!base) return null
  const o = detailOverrides[numero] ?? {}
  return {
    ...base,
    telephone: o.telephone ?? "+237 6 99 00 11 22",
    email: o.email ?? `${base.nom.toLowerCase().replace(/\s+/g, ".")}@etu.uy1.cm`,
    dateNaissance: o.dateNaissance ?? "08 janv. 2002",
    faculte: o.faculte ?? "Faculté des Arts, Lettres et Sciences Humaines",
    niveau: o.niveau ?? "Licence 2",
    anneeAcademique: o.anneeAcademique ?? "2025 – 2026",
    typeChambre: o.typeChambre ?? "Commune",
    chambre: o.chambre !== undefined ? o.chambre : null,
    pieces:
      o.pieces ?? [
        { nom: "Carte Nationale d'Identité", statut: "Validé" },
        { nom: "Acte de naissance", statut: "Validé" },
        { nom: "Reçu de préinscription", statut: "En attente" },
        { nom: "Photo d'identité", statut: "En attente" },
      ],
    paiement: o.paiement ?? { total: 60000, paye: 0, echeance: "—" },
    historique:
      o.historique ?? [
        { date: base.date + " 2025", action: "Dossier soumis en ligne" },
      ],
  }
}

// --- Structure des bâtiments (ajout de chambres) ---

export const batimentsOptions = ["A", "B", "C", "D", "E", "F", "G", "H", "L"]

export const batiments = [
  { code: "A", cite: "Ancienne Cité Universitaire", niveaux: 3, chambresParNiveau: 32, concierge: "Mme Essomba Régine", type: "Commune" },
  { code: "B", cite: "Ancienne Cité Universitaire", niveaux: 3, chambresParNiveau: 32, concierge: "M. Bekolo Pascal", type: "Commune" },
  { code: "C", cite: "Ancienne Cité Universitaire", niveaux: 2, chambresParNiveau: 16, concierge: "Mme Ngo Bell Sylvie", type: "Individuelle" },
  { code: "D", cite: "Nouvelle Cité Universitaire", niveaux: 3, chambresParNiveau: 24, concierge: "M. Onana Victor", type: "Commune" },
  { code: "E", cite: "Nouvelle Cité Universitaire", niveaux: 2, chambresParNiveau: 20, concierge: "Mme Fouda Brigitte", type: "Individuelle" },
]

// Inventaire mobilier standard contrôlé par le concierge à l'attribution
export const mobilierStandard = [
  { item: "Lit", quantiteIndiv: 1 },
  { item: "Matelas", quantiteIndiv: 1 },
  { item: "Table d'étude", quantiteIndiv: 1 },
  { item: "Chaise", quantiteIndiv: 1 },
  { item: "Poubelle", quantiteIndiv: 1 },
  { item: "Raclette", quantiteIndiv: 1 },
  { item: "Étagère / placard", quantiteIndiv: 1 },
]

// Annexes obligatoires par niveau de bâtiment
export const annexesNiveau = [
  { item: "Toilettes", detail: "2 blocs · 4 à 6 compartiments" },
  { item: "Buanderie", detail: "1 par niveau" },
  { item: "Magasin", detail: "1 par niveau" },
]

// ─────────────────────────────────────────────────────────────
// M1 — Formulaire de demande de logement (étudiant)
// ─────────────────────────────────────────────────────────────

// La fiche d'information en ligne (imprimée et signée) est la pièce
// maîtresse : le système la scanne (OCR) pour pré-remplir automatiquement
// les informations personnelles de l'étudiant.

export const piecesRequises = [
  {
    id: "fiche-info",
    nom: "Fiche d'information en ligne signée",
    description: "Photocopie de la fiche d'information en ligne dûment signée",
    formats: "PDF, JPG, PNG",
    obligatoire: true,
    ocr: true, // déclenche l'extraction automatique des données
  },
  {
    id: "cni",
    nom: "Carte Nationale d'Identité",
    description: "Photocopie de la carte nationale d'identité",
    formats: "PDF, JPG, PNG",
    obligatoire: true,
    ocr: false,
  },
  {
    id: "acte-naissance",
    nom: "Acte de naissance",
    description: "Une photocopie de l'acte de naissance",
    formats: "PDF, JPG, PNG",
    obligatoire: true,
    ocr: false,
  },
  {
    id: "recu-droits",
    nom: "Reçu des droits universitaires (anciens)",
    description: "Photocopie du reçu des droits universitaires de l'année dernière",
    formats: "PDF, JPG, PNG",
    obligatoire: false, // conditionnel — ancien uniquement
    ocr: false,
    condition: "ancien",
  },
  {
    id: "recu-preinscription",
    nom: "Reçu de préinscription (nouveaux)",
    description: "Photocopie du reçu des frais de préinscription",
    formats: "PDF, JPG, PNG",
    obligatoire: false, // conditionnel — nouveau uniquement
    ocr: false,
    condition: "nouveau",
  },
  {
    id: "photos-4x4",
    nom: "02 photos 4×4",
    description: "Deux photos d'identité format 4×4 cm sur fond blanc",
    formats: "JPG, PNG",
    obligatoire: true,
    ocr: false,
  },
]

// Simulation des données extraites par OCR de la fiche d'information
export const ocrExtraction = {
  nom: "Mballa Nguema",
  prenom: "Aline",
  dateNaissance: "14/03/2003",
  lieuNaissance: "Bafoussam",
  telephone: "+237 6 90 12 34 56",
  email: "aline.mballa@facsciences.uy1.cm",
  matricule: "21A0457UY1",
  faculte: "Faculté des Sciences",
  niveau: "Licence 3",
  anneeAcademique: "2025 – 2026",
  adresseFamille: "Quartier Kamkop, Bafoussam, Région de l'Ouest",
  boursier: true,
  confidence: 94, // % de confiance OCR
}

export const facultes = [
  "Faculté des Sciences",
  "Faculté des Arts, Lettres et Sciences Humaines",
  "Faculté des Arts, Lettres et Sciences Humaines",
  "Faculté de Médecine et des Sciences Biomédicales",
  "Faculté des Sciences de l'Éducation",
  "École Nationale Supérieure Polytechnique de Yaoundé",
  "École Normale Supérieure de Yaoundé",
  "Institut Universitaire de Technologie du Bois de Mbalmayo",
]

export const niveauxEtude = [
  "Licence 1",
  "Licence 2",
  "Licence 3",
  "Master 1",
  "Master 2",
  "Doctorat",
]

export const typesChambres = [
  { type: "Commune", description: "Chambre partagée (2 occupants)", tarif: 50000 },
  { type: "Individuelle", description: "Chambre individuelle (1 occupant)", tarif: 60000 },
]

export const citesDisponibles = [
  { nom: "Ancienne Cité Universitaire", batiments: ["A", "B", "C"], places: 68 },
  { nom: "Nouvelle Cité Universitaire", batiments: ["D", "E"], places: 44 },
]

// Historique complet du dossier étudiant (vue détaillée)
export const dossierHistoriqueComplet = [
  {
    date: "02 oct. 2025",
    heure: "14:30",
    action: "Chambre A-214 attribuée",
    detail: "Attribution par P. Nkolo — Bâtiment A, Niveau 2, chambre commune",
    type: "attribution" as const,
  },
  {
    date: "02 oct. 2025",
    heure: "10:15",
    action: "Paiement partiel reçu",
    detail: "35 000 FCFA via MTN Mobile Money — Réf. TXN-88921",
    type: "paiement" as const,
  },
  {
    date: "26 sept. 2025",
    heure: "16:45",
    action: "Dossier retenu par la commission",
    detail: "Score : 82/100 — Critères remplis : boursière, distance significative (Bafoussam)",
    type: "decision" as const,
  },
  {
    date: "22 sept. 2025",
    heure: "09:00",
    action: "Examen par la commission d'attribution",
    detail: "Dossier transmis à la session Campagne 2025–2026",
    type: "examen" as const,
  },
  {
    date: "18 sept. 2025",
    heure: "11:20",
    action: "Pièces justificatives validées",
    detail: "CNI, acte de naissance et reçu conformes",
    type: "validation" as const,
  },
  {
    date: "14 sept. 2025",
    heure: "08:50",
    action: "Données OCR vérifiées",
    detail: "Informations extraites de la fiche validées par l'étudiant — confiance OCR : 94 %",
    type: "validation" as const,
  },
  {
    date: "12 sept. 2025",
    heure: "15:42",
    action: "Dossier soumis en ligne",
    detail: "Numéro attribué : DCOU-2025-04872 — Fiche scannée + 5 pièces téléversées",
    type: "soumission" as const,
  },
]

// ─────────────────────────────────────────────────────────────
// M2 — Commission d'attribution numérique
// ─────────────────────────────────────────────────────────────

export const commissionMembres = [
  { nom: "Pr. Essama Joseph", role: "Président de commission", initiales: "EJ", vote: "Présent" as const },
  { nom: "Dr. Nkolo Martine", role: "Membre — Affaires sociales", initiales: "NM", vote: "Présent" as const },
  { nom: "M. Tchouamou René", role: "Membre — Logement", initiales: "TR", vote: "Absent" as const },
  { nom: "Mme Abega Clarisse", role: "Membre — Scolarité", initiales: "AC", vote: "Présent" as const },
  { nom: "M. Owona Bertrand", role: "Secrétaire de commission", initiales: "OB", vote: "Présent" as const },
]

export const criteresSelection = [
  { critere: "Statut boursier", poids: 30, actif: true },
  { critere: "Distance domicile / campus", poids: 25, actif: true },
  { critere: "Année d'étude (priorité L1/M1)", poids: 20, actif: true },
  { critere: "Situation sociale (orphelin, soutien de famille)", poids: 15, actif: true },
  { critere: "Résultats académiques", poids: 10, actif: false },
]

export type CommissionStatut = "À examiner" | "Retenu" | "Refusé" | "En délibération"

export const commissionDossiers = [
  {
    numero: "DCOU-2025-04872", nom: "Aline Mballa", matricule: "21A0457UY1",
    faculte: "Sciences", boursier: true, distance: "Bafoussam (280 km)",
    note: 82, statut: "Retenu" as CommissionStatut, initiales: "AM",
    commentaire: "Dossier complet, boursière, distance significative.",
  },
  {
    numero: "DCOU-2025-04871", nom: "Junior Fotso", matricule: "22B1180UY1",
    faculte: "Droit", boursier: false, distance: "Yaoundé (8 km)",
    note: 44, statut: "En délibération" as CommissionStatut, initiales: "JF",
    commentaire: "Domicile proche, non boursier — dossier à rediscuter.",
  },
  {
    numero: "DCOU-2025-04870", nom: "Carine Ekani", matricule: "21C0902UY1",
    faculte: "Sciences", boursier: true, distance: "Douala (240 km)",
    note: 78, statut: "Retenu" as CommissionStatut, initiales: "CE",
    commentaire: "Situation sociale difficile confirmée.",
  },
  {
    numero: "DCOU-2025-04869", nom: "Boris Atangana", matricule: "23A0044UY1",
    faculte: "Économie", boursier: false, distance: "Yaoundé (3 km)",
    note: 21, statut: "Refusé" as CommissionStatut, initiales: "BA",
    commentaire: "Acte de naissance non conforme, domicile trop proche.",
  },
  {
    numero: "DCOU-2025-04868", nom: "Sandra Bilon", matricule: "22A0731UY1",
    faculte: "Lettres", boursier: true, distance: "Ngaoundéré (320 km)",
    note: 91, statut: "À examiner" as CommissionStatut, initiales: "SB",
    commentaire: "",
  },
  {
    numero: "DCOU-2025-04867", nom: "Yves Ndzana", matricule: "21B0556UY1",
    faculte: "Polytechnique", boursier: false, distance: "Ebolowa (200 km)",
    note: 65, statut: "Retenu" as CommissionStatut, initiales: "YN",
    commentaire: "Soutien de famille confirmé par assistante sociale.",
  },
]

export const commissionStats = {
  total: 4872,
  aExaminer: 612,
  enDeliberation: 348,
  retenus: 1248,
  refuses: 2664,
  sessionEnCours: "Campagne 2025–2026",
  dateOuverture: "15 sept. 2025",
  dateCloture: "30 oct. 2025",
}

// ── Sessions de commission ───────────────────────────────────

export type SessionStatut = "Programmée" | "En cours" | "Clôturée" | "Annulée"

export const sessionsCommission = [
  {
    id: "SES-001",
    titre: "Session 1 — Examen des dossiers prioritaires",
    date: "22 sept. 2025",
    heure: "09:00 – 12:30",
    statut: "Clôturée" as SessionStatut,
    dossiersPrevus: 120,
    dossiersTraites: 120,
    retenus: 84,
    refuses: 36,
    membresPresents: 4,
    membresTotaux: 5,
    quorum: true,
  },
  {
    id: "SES-002",
    titre: "Session 2 — Dossiers boursiers et situations sociales",
    date: "29 sept. 2025",
    heure: "09:00 – 13:00",
    statut: "Clôturée" as SessionStatut,
    dossiersPrevus: 200,
    dossiersTraites: 198,
    retenus: 142,
    refuses: 56,
    membresPresents: 5,
    membresTotaux: 5,
    quorum: true,
  },
  {
    id: "SES-003",
    titre: "Session 3 — Dossiers réguliers (Ancienne Cité Universitaire)",
    date: "06 oct. 2025",
    heure: "09:00 – 16:00",
    statut: "En cours" as SessionStatut,
    dossiersPrevus: 350,
    dossiersTraites: 214,
    retenus: 128,
    refuses: 86,
    membresPresents: 4,
    membresTotaux: 5,
    quorum: true,
  },
  {
    id: "SES-004",
    titre: "Session 4 — Dossiers réguliers (Nouvelle Cité Universitaire)",
    date: "13 oct. 2025",
    heure: "09:00 – 16:00",
    statut: "Programmée" as SessionStatut,
    dossiersPrevus: 280,
    dossiersTraites: 0,
    retenus: 0,
    refuses: 0,
    membresPresents: 0,
    membresTotaux: 5,
    quorum: false,
  },
  {
    id: "SES-005",
    titre: "Session 5 — Recours et cas spéciaux",
    date: "20 oct. 2025",
    heure: "10:00 – 12:00",
    statut: "Programmée" as SessionStatut,
    dossiersPrevus: 45,
    dossiersTraites: 0,
    retenus: 0,
    refuses: 0,
    membresPresents: 0,
    membresTotaux: 5,
    quorum: false,
  },
]

// Votes consolidés par dossier (détail par membre)
export const votesConsolides = [
  {
    dossier: "DCOU-2025-04872",
    nom: "Aline Mballa",
    initiales: "AM",
    votes: [
      { membre: "EJ", decision: "Retenu" as const, note: 5, commentaire: "Très bon dossier." },
      { membre: "NM", decision: "Retenu" as const, note: 4, commentaire: "Situation sociale confirmée." },
      { membre: "AC", decision: "Retenu" as const, note: 5, commentaire: "Boursière, prioritaire." },
      { membre: "OB", decision: "Retenu" as const, note: 4, commentaire: "" },
    ],
    scoreParCritere: { boursier: 30, distance: 22, annee: 15, social: 15 },
    scoreFinal: 82,
    decisionFinale: "Retenu" as CommissionStatut,
  },
  {
    dossier: "DCOU-2025-04871",
    nom: "Junior Fotso",
    initiales: "JF",
    votes: [
      { membre: "EJ", decision: "Refusé" as const, note: 2, commentaire: "Domicile trop proche." },
      { membre: "NM", decision: "Retenu" as const, note: 3, commentaire: "Situation familiale à vérifier." },
      { membre: "AC", decision: "Refusé" as const, note: 2, commentaire: "Non prioritaire." },
      { membre: "OB", decision: "Refusé" as const, note: 2, commentaire: "" },
    ],
    scoreParCritere: { boursier: 0, distance: 5, annee: 20, social: 10 },
    scoreFinal: 44,
    decisionFinale: "En délibération" as CommissionStatut,
  },
  {
    dossier: "DCOU-2025-04869",
    nom: "Boris Atangana",
    initiales: "BA",
    votes: [
      { membre: "EJ", decision: "Refusé" as const, note: 1, commentaire: "Dossier incomplet, domicile Yaoundé." },
      { membre: "NM", decision: "Refusé" as const, note: 1, commentaire: "Aucune priorité." },
      { membre: "AC", decision: "Refusé" as const, note: 1, commentaire: "Acte de naissance non conforme." },
      { membre: "OB", decision: "Refusé" as const, note: 1, commentaire: "" },
    ],
    scoreParCritere: { boursier: 0, distance: 3, annee: 10, social: 8 },
    scoreFinal: 21,
    decisionFinale: "Refusé" as CommissionStatut,
  },
]

// Journal d'audit de la commission
export const journalAudit = [
  {
    date: "06 oct. 2025",
    heure: "14:12",
    acteur: "Pr. Essama Joseph",
    action: "Vote enregistré",
    detail: "Dossier DCOU-2025-04868 (Sandra Bilon) — Retenu, note 5/5",
    session: "SES-003",
  },
  {
    date: "06 oct. 2025",
    heure: "11:45",
    acteur: "Dr. Nkolo Martine",
    action: "Vote enregistré",
    detail: "Dossier DCOU-2025-04871 (Junior Fotso) — Retenu, note 3/5",
    session: "SES-003",
  },
  {
    date: "06 oct. 2025",
    heure: "09:02",
    acteur: "Système",
    action: "Session ouverte",
    detail: "Session SES-003 — 350 dossiers chargés, quorum atteint (4/5)",
    session: "SES-003",
  },
  {
    date: "29 sept. 2025",
    heure: "13:05",
    acteur: "Système",
    action: "Session clôturée",
    detail: "Session SES-002 — 198/200 dossiers traités, 142 retenus, 56 refusés",
    session: "SES-002",
  },
  {
    date: "29 sept. 2025",
    heure: "12:30",
    acteur: "Pr. Essama Joseph",
    action: "Liste générée",
    detail: "Export PDF des résultats de la session SES-002 signé par le Président",
    session: "SES-002",
  },
  {
    date: "29 sept. 2025",
    heure: "09:00",
    acteur: "Système",
    action: "Session ouverte",
    detail: "Session SES-002 — 200 dossiers chargés, quorum atteint (5/5)",
    session: "SES-002",
  },
  {
    date: "22 sept. 2025",
    heure: "12:35",
    acteur: "Système",
    action: "Session clôturée",
    detail: "Session SES-001 — 120/120 dossiers traités, 84 retenus, 36 refusés",
    session: "SES-001",
  },
  {
    date: "22 sept. 2025",
    heure: "09:00",
    acteur: "Système",
    action: "Session ouverte",
    detail: "Session SES-001 — 120 dossiers chargés, quorum atteint (4/5)",
    session: "SES-001",
  },
  {
    date: "15 sept. 2025",
    heure: "08:00",
    acteur: "Daniel Abena",
    action: "Campagne ouverte",
    detail: "Ouverture de la Campagne 2025–2026, critères de sélection configurés",
    session: "—",
  },
]

// ─────────────────────────────────────────────────────────────
// M5 — Renouvellement automatisé
// ─────────────────────────────────────────────────────────────

export type RenouvellementStatut = "Validé" | "En attente" | "Non répondu" | "Refusé" | "Libéré"

export const renouvellements = [
  {
    numero: "RNV-2025-1021", nom: "Aline Mballa", matricule: "21A0457UY1",
    chambre: "A-214", cite: "Bâtiment A", statut: "Validé" as RenouvellementStatut,
    dateReponse: "10 oct. 2025", detteLoyer: false, reinscrit: true, initiales: "AM",
  },
  {
    numero: "RNV-2025-1022", nom: "Yves Ndzana", matricule: "21B0556UY1",
    chambre: "G-019", cite: "Bâtiment G", statut: "En attente" as RenouvellementStatut,
    dateReponse: "—", detteLoyer: false, reinscrit: true, initiales: "YN",
  },
  {
    numero: "RNV-2025-1023", nom: "Larissa Manga", matricule: "23C0218UY1",
    chambre: "D-108", cite: "Bâtiment D", statut: "Non répondu" as RenouvellementStatut,
    dateReponse: "—", detteLoyer: true, reinscrit: false, initiales: "LM",
  },
  {
    numero: "RNV-2025-1024", nom: "Cédric Owona", matricule: "22B0489UY1",
    chambre: "G-077", cite: "Bâtiment G", statut: "Refusé" as RenouvellementStatut,
    dateReponse: "12 oct. 2025", detteLoyer: true, reinscrit: true, initiales: "CO",
  },
  {
    numero: "RNV-2025-1025", nom: "Sandra Bilon", matricule: "22A0731UY1",
    chambre: "A-215", cite: "Bâtiment A", statut: "En attente" as RenouvellementStatut,
    dateReponse: "—", detteLoyer: false, reinscrit: true, initiales: "SB",
  },
]

export const renouvellementStats = [
  { label: "Validés", valeur: 834, total: 1248, pourcentage: 67, tendance: "up" as const },
  { label: "En attente", valeur: 286, total: 1248, pourcentage: 23, tendance: "neutral" as const },
  { label: "Non répondus", valeur: 98, total: 1248, pourcentage: 8, tendance: "neutral" as const },
  { label: "Refusés", valeur: 30, total: 1248, pourcentage: 2, tendance: "neutral" as const },
]

export const renouvellementParCite = [
  { cite: "Bâtiment A", valide: 290, total: 412, dateLimit: "30 oct. 2025" },
  { cite: "Bâtiment D", valide: 365, total: 530, dateLimit: "30 oct. 2025" },
  { cite: "Bâtiment G", valide: 179, total: 306, dateLimit: "30 oct. 2025" },
]

// ─────────────────────────────────────────────────────────────
// M6 — Notifications & Alertes
// ─────────────────────────────────────────────────────────────

export type NotifType = "Statut dossier" | "Paiement" | "Renouvellement" | "Communication" | "Maintenance"
export type NotifCanal = "SMS" | "Email" | "SMS + Email"

export const notifications = [
  {
    id: "NOTIF-001", type: "Communication" as NotifType, canal: "SMS + Email" as NotifCanal,
    sujet: "Calendrier d'attribution 2025 — Résultats disponibles",
    destinataires: "Tous les demandeurs (4 872)", envoiDate: "02 oct. 2025 · 09:00",
    tauxLecture: 78, statut: "Envoyé",
  },
  {
    id: "NOTIF-002", type: "Paiement" as NotifType, canal: "SMS" as NotifCanal,
    sujet: "Rappel : solde de 25 000 FCFA à régler avant le 30 oct.",
    destinataires: "Étudiants avec solde restant (414)", envoiDate: "15 oct. 2025 · 08:00",
    tauxLecture: 64, statut: "Envoyé",
  },
  {
    id: "NOTIF-003", type: "Renouvellement" as NotifType, canal: "SMS + Email" as NotifCanal,
    sujet: "Période de renouvellement ouverte — Action requise",
    destinataires: "Résidents actuels (1 248)", envoiDate: "01 oct. 2025 · 07:30",
    tauxLecture: 82, statut: "Envoyé",
  },
  {
    id: "NOTIF-004", type: "Statut dossier" as NotifType, canal: "Email" as NotifCanal,
    sujet: "Votre dossier DCOU-2025-04869 a été refusé",
    destinataires: "Boris Atangana", envoiDate: "20 sept. 2025 · 14:22",
    tauxLecture: 100, statut: "Envoyé",
  },
  {
    id: "NOTIF-005", type: "Communication" as NotifType, canal: "SMS" as NotifCanal,
    sujet: "Coupure d'eau prévue — Bâtiment A, Niveau 2 — 25 oct.",
    destinataires: "Résidents Niveau 2, Bât. A (160)", envoiDate: "23 oct. 2025 · 10:00",
    tauxLecture: 71, statut: "Envoyé",
  },
  {
    id: "NOTIF-006", type: "Maintenance" as NotifType, canal: "Email" as NotifCanal,
    sujet: "Ticket TKT-087 résolu — Fuite sanitaires, Bâtiment G Niveau 1",
    destinataires: "Signalant + gestionnaire (2)", envoiDate: "22 oct. 2025 · 16:45",
    tauxLecture: 100, statut: "Envoyé",
  },
]

export const notifStats = [
  { label: "Envoyées ce mois", valeur: "2 847", evolution: "+340 vs mois passé", tendance: "up" as const },
  { label: "Taux lecture SMS", valeur: "71%", evolution: "+5 pts", tendance: "up" as const },
  { label: "Taux lecture Email", valeur: "84%", evolution: "+2 pts", tendance: "up" as const },
  { label: "Alertes automatiques", valeur: "94%", evolution: "taux de délivrance", tendance: "neutral" as const },
]

export const notifAutomatiques = [
  { evenement: "Changement de statut de dossier", canal: "Email + SMS", actif: true },
  { evenement: "Paiement confirmé", canal: "Email + SMS", actif: true },
  { evenement: "Rappel solde restant (J-7)", canal: "SMS", actif: true },
  { evenement: "Ouverture période de renouvellement", canal: "Email + SMS", actif: true },
  { evenement: "Ticket de maintenance résolu", canal: "Email", actif: true },
  { evenement: "Document expiré ou refusé", canal: "Email", actif: false },
]

// ─────────────────────────────────────────────────────────────
// M7 — Activités des cités
// ─────────────────────────────────────────────────────────────

export type ActiviteCategorie = "Sportif" | "Culturel" | "Académique" | "Associatif" | "Annonce"

export const activites = [
  {
    id: "ACT-001", titre: "Tournoi de football inter-bâtiments", categorie: "Sportif" as ActiviteCategorie,
    cite: "Bâtiment D", date: "28 oct. 2025", heure: "15h00",
    capacite: 200, inscrits: 147, statut: "Ouvert",
    description: "Tournoi annuel inter-bâtiments, phase de poules. Inscription par équipe de 11.",
  },
  {
    id: "ACT-002", titre: "Soirée culturelle — Journée de l'Unité", categorie: "Culturel" as ActiviteCategorie,
    cite: "Bâtiment A", date: "20 oct. 2025", heure: "19h00",
    capacite: 300, inscrits: 300, statut: "Complet",
    description: "Spectacle de danses traditionnelles et exposition culinaire.",
  },
  {
    id: "ACT-003", titre: "Atelier préparation aux concours de la fonction publique", categorie: "Académique" as ActiviteCategorie,
    cite: "Tous bâtiments", date: "05 nov. 2025", heure: "09h00",
    capacite: 150, inscrits: 89, statut: "Ouvert",
    description: "Atelier animé par d'anciens lauréats. Méthodologie et retours d'expérience.",
  },
  {
    id: "ACT-004", titre: "Assemblée générale — Association Entraide Bât. D", categorie: "Associatif" as ActiviteCategorie,
    cite: "Bâtiment D", date: "15 oct. 2025", heure: "17h00",
    capacite: 80, inscrits: 54, statut: "Passé",
    description: "AG statutaire, élection du nouveau bureau.",
  },
  {
    id: "ACT-005", titre: "Coupure d'électricité programmée — Niveau 2", categorie: "Annonce" as ActiviteCategorie,
    cite: "Bâtiment A", date: "30 oct. 2025", heure: "08h00",
    capacite: 0, inscrits: 0, statut: "Annonce",
    description: "Maintenance du réseau électrique. Durée estimée : 4 heures.",
  },
  {
    id: "ACT-006", titre: "Journée portes ouvertes — Bibliothèque universitaire", categorie: "Académique" as ActiviteCategorie,
    cite: "Tous bâtiments", date: "10 nov. 2025", heure: "10h00",
    capacite: 500, inscrits: 213, statut: "Ouvert",
    description: "Présentation des ressources numériques et formation à la recherche documentaire.",
  },
]

export const associations = [
  {
    nom: "Association Entraide Bât. D", cite: "Bâtiment D",
    membres: 124, president: "Olivier Mbang", actif: true,
    description: "Entraide sociale, soutien scolaire, activités communautaires.",
  },
  {
    nom: "Club Culturel Bât. A", cite: "Bâtiment A",
    membres: 87, president: "Nadia Essono", actif: true,
    description: "Promotion des arts, danses et traditions camerounaises.",
  },
  {
    nom: "STIC Bât. G — Sciences & Tech", cite: "Bâtiment G",
    membres: 56, president: "Patrick Nkoa", actif: true,
    description: "Hackathons, ateliers coding, projets tech étudiants.",
  },
  {
    nom: "Sports & Loisirs UY1", cite: "Tous bâtiments",
    membres: 203, president: "Hervé Etoundi", actif: true,
    description: "Organisation des tournois inter-bâtiments et sorties sportives.",
  },
]

export const activiteStats = [
  { label: "Événements ce mois", valeur: 8, evolution: "+3 vs mois passé", tendance: "up" as const },
  { label: "Participants inscrits", valeur: 803, evolution: "+12%", tendance: "up" as const },
  { label: "Associations actives", valeur: 4, evolution: "stable", tendance: "neutral" as const },
  { label: "Taux de remplissage", valeur: "68%", evolution: "+5 pts", tendance: "up" as const },
]

// ─────────────────────────────────────────────────────────────
// M8 — Gestion des infrastructures
// ─────────────────────────────────────────────────────────────

export type InfraType = "Bâtiment" | "Sanitaires" | "Restauration" | "Sport" | "Réseau" | "Espace commun"
export type InfraEtat = "Bon" | "Dégradé" | "En maintenance" | "Hors service"
export type TicketStatut = "Signalé" | "Assigné" | "En cours" | "Résolu" | "Fermé"

export const infrastructures = [
  {
    id: "INF-001", nom: "Bâtiment A — Niveau 2", type: "Bâtiment" as InfraType,
    cite: "Bâtiment A", etat: "Bon" as InfraEtat,
    capacite: "160 lits", derniereIntervention: "15 sept. 2025",
    description: "3 niveaux, chambres individuelles, rénové en 2022.",
  },
  {
    id: "INF-002", nom: "Sanitaires — Bâtiment A, Niveau 2", type: "Sanitaires" as InfraType,
    cite: "Bâtiment A", etat: "Dégradé" as InfraEtat,
    capacite: "6 compartiments", derniereIntervention: "02 oct. 2025",
    description: "Fuite constatée dans 2 compartiments. Ticket en cours.",
  },
  {
    id: "INF-003", nom: "Restaurant universitaire — Bâtiment D", type: "Restauration" as InfraType,
    cite: "Bâtiment D", etat: "Bon" as InfraEtat,
    capacite: "400 couverts/jour", derniereIntervention: "10 oct. 2025",
    description: "Cuisine centrale rénovée, service midi et soir.",
  },
  {
    id: "INF-004", nom: "Terrain de sport — Bâtiment G", type: "Sport" as InfraType,
    cite: "Bâtiment G", etat: "En maintenance" as InfraEtat,
    capacite: "200 spectateurs", derniereIntervention: "20 oct. 2025",
    description: "Revêtement en cours de réfection. Réouverture prévue le 5 nov.",
  },
  {
    id: "INF-005", nom: "Réseau électrique — Bâtiment A", type: "Réseau" as InfraType,
    cite: "Bâtiment A", etat: "Bon" as InfraEtat,
    capacite: "—", derniereIntervention: "30 oct. 2025",
    description: "Maintenance préventive programmée Niveau 2.",
  },
  {
    id: "INF-006", nom: "Salle de réunion — Bâtiment G", type: "Espace commun" as InfraType,
    cite: "Bâtiment G", etat: "Hors service" as InfraEtat,
    capacite: "60 personnes", derniereIntervention: "—",
    description: "Dégât des eaux, fermeture provisoire. Expertise en cours.",
  },
]

export const tickets = [
  {
    id: "TKT-088", titre: "Fuite d'eau — sanitaires Bâtiment A, Niveau 2",
    cite: "Bâtiment A", signalePar: "Résidente anonyme", dateSignalement: "18 oct. 2025",
    statut: "En cours" as TicketStatut, priorite: "Haute", assigneA: "M. Bekolo Pascal",
    description: "Fuite persistante depuis 3 jours, plancher inondé après usage.",
  },
  {
    id: "TKT-087", titre: "Ampoules grillées — couloir Bâtiment A, Niveau 1",
    cite: "Bâtiment A", signalePar: "Jean-Paul Ella", dateSignalement: "17 oct. 2025",
    statut: "Résolu" as TicketStatut, priorite: "Normale", assigneA: "Technicien électricité",
    description: "5 ampoules non fonctionnelles dans le couloir principal.",
  },
  {
    id: "TKT-086", titre: "Porte cassée — chambre G-019, Bâtiment G",
    cite: "Bâtiment G", signalePar: "Yves Ndzana", dateSignalement: "16 oct. 2025",
    statut: "Assigné" as TicketStatut, priorite: "Haute", assigneA: "M. Onana Victor",
    description: "Serrure défectueuse, porte ne se ferme plus correctement.",
  },
  {
    id: "TKT-085", titre: "Canalisation bouchée — toilettes Bâtiment D, Niveau 1",
    cite: "Bâtiment D", signalePar: "Concierge Niv. 1", dateSignalement: "15 oct. 2025",
    statut: "Résolu" as TicketStatut, priorite: "Haute", assigneA: "Plomberie externe",
    description: "Débouchage effectué le 17 oct. Contrôle prévu sous 7 jours.",
  },
  {
    id: "TKT-084", titre: "Dégât des eaux — salle de réunion Bâtiment G",
    cite: "Bâtiment G", signalePar: "Mme Fouda Brigitte", dateSignalement: "10 oct. 2025",
    statut: "Signalé" as TicketStatut, priorite: "Critique", assigneA: "—",
    description: "Infiltration depuis le toit, plafond endommagé sur 4 m².",
  },
  {
    id: "TKT-083", titre: "Réseau Wi-Fi hors service — Bâtiment D, Niveau 1",
    cite: "Bâtiment D", signalePar: "Multiple résidents", dateSignalement: "22 oct. 2025",
    statut: "En cours" as TicketStatut, priorite: "Normale", assigneA: "Technicien réseau",
    description: "Routeur principal Niveau 1 défaillant, remplacement commandé.",
  },
]

export const infraStats = [
  { label: "Tickets ouverts", valeur: 3, evolution: "dont 1 critique", tendance: "neutral" as const },
  { label: "Résolus ce mois", valeur: 12, evolution: "+4 vs mois passé", tendance: "up" as const },
  { label: "Délai moy. résolution", valeur: "2,4 j", evolution: "-0,8 j", tendance: "up" as const },
  { label: "Infrastructures OK", valeur: "67%", evolution: "4/6 équipements", tendance: "neutral" as const },
]

export const planningMaintenance = [
  {
    id: "MAINT-021", titre: "Révision réseau électrique — Bloc B",
    cite: "Ancienne Cité", date: "30 oct. 2025", duree: "4 h",
    technicien: "Camtel Électricité", statut: "Programmé",
  },
  {
    id: "MAINT-022", titre: "Nettoyage citernes d'eau — Nouvelle Cité",
    cite: "Nouvelle Cité Universitaire", date: "05 nov. 2025", duree: "1 j",
    technicien: "Service hygiène UY1", statut: "Programmé",
  },
  {
    id: "MAINT-020", titre: "Inspection toiture Bloc A",
    cite: "Ancienne Cité", date: "12 oct. 2025", duree: "2 h",
    technicien: "Entreprise BTP Rénov'Cam", statut: "Terminé",
  },
]

// ─────────────────────────────────────────────────────────────
// M9 — Archives administratives
// ─────────────────────────────────────────────────────────────

export type ArchiveCategorie =
  | "Attribution"
  | "Procès-verbal"
  | "Paiement"
  | "Correspondance"
  | "RH"
  | "Infrastructure"

export const archives = [
  {
    id: "ARC-2025-001", nom: "PV Commission attribution — Rentrée 2025", categorie: "Procès-verbal" as ArchiveCategorie,
    date: "05 oct. 2025", taille: "2,3 Mo", format: "PDF", auteur: "Pr. Essama Joseph",
    annee: "2025",
  },
  {
    id: "ARC-2025-002", nom: "Listes d'attribution — Ancienne Cité Universitaire 2025", categorie: "Attribution" as ArchiveCategorie,
    date: "06 oct. 2025", taille: "1,1 Mo", format: "PDF", auteur: "P. Nkolo",
    annee: "2025",
  },
  {
    id: "ARC-2025-003", nom: "Rapport financier — Encaissements Sept. 2025", categorie: "Paiement" as ArchiveCategorie,
    date: "01 oct. 2025", taille: "890 Ko", format: "XLSX", auteur: "H. Tchami",
    annee: "2025",
  },
  {
    id: "ARC-2025-004", nom: "Correspondance — Réponse MINESUP logement prioritaire", categorie: "Correspondance" as ArchiveCategorie,
    date: "22 sept. 2025", taille: "340 Ko", format: "PDF", auteur: "Direction DCOU",
    annee: "2025",
  },
  {
    id: "ARC-2024-088", nom: "PV Commission attribution — Rentrée 2024", categorie: "Procès-verbal" as ArchiveCategorie,
    date: "10 oct. 2024", taille: "2,1 Mo", format: "PDF", auteur: "Pr. Essama Joseph",
    annee: "2024",
  },
  {
    id: "ARC-2025-005", nom: "Rapport état infrastructures — T3 2025", categorie: "Infrastructure" as ArchiveCategorie,
    date: "15 oct. 2025", taille: "4,7 Mo", format: "PDF", auteur: "Service technique",
    annee: "2025",
  },
  {
    id: "ARC-2024-075", nom: "Listes d'attribution — Nouvelle Cité Universitaire 2024", categorie: "Attribution" as ArchiveCategorie,
    date: "08 oct. 2024", taille: "980 Ko", format: "PDF", auteur: "P. Nkolo",
    annee: "2024",
  },
  {
    id: "ARC-2025-006", nom: "Contrat maintenance réseau électrique 2025", categorie: "Infrastructure" as ArchiveCategorie,
    date: "02 janv. 2025", taille: "1,5 Mo", format: "PDF", auteur: "Direction DCOU",
    annee: "2025",
  },
]

export const archiveCategories = [
  { label: "Tous", count: archives.length },
  { label: "Attribution", count: archives.filter((a) => a.categorie === "Attribution").length },
  { label: "Procès-verbal", count: archives.filter((a) => a.categorie === "Procès-verbal").length },
  { label: "Paiement", count: archives.filter((a) => a.categorie === "Paiement").length },
  { label: "Correspondance", count: archives.filter((a) => a.categorie === "Correspondance").length },
  { label: "Infrastructure", count: archives.filter((a) => a.categorie === "Infrastructure").length },
  { label: "RH", count: archives.filter((a) => a.categorie === "RH").length },
]

export const archiveStats = [
  { label: "Documents numérisés", valeur: "1 247", evolution: "+38 ce mois", tendance: "up" as const },
  { label: "Espace utilisé", valeur: "4,2 Go", evolution: "/ 20 Go alloués", tendance: "neutral" as const },
  { label: "Années archivées", valeur: "8", evolution: "2017 → 2025", tendance: "neutral" as const },
  { label: "Téléchargements ce mois", valeur: "214", evolution: "+12%", tendance: "up" as const },
]

// ─────────────────────────────────────────────────────────────
// Espace étudiant — extensions
// ─────────────────────────────────────────────────────────────

export const etudiantRenouvellement = {
  statut: "En attente" as RenouvellementStatut,
  chambre: "C-214",
  cite: "Ancienne Cité Universitaire",
  dateLimit: "30 oct. 2025",
  detteLoyer: false,
  reinscrit: true,
  prochainePeriode: "2026–2027",
}

export const etudiantActivites = activites.filter(
  (a) => a.cite === "Ancienne Cité Universitaire" || a.cite === "Toutes les cités"
).slice(0, 3)
