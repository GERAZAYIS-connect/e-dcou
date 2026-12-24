import { errorMessage } from "../../lib/client/api"
import type { Locale } from "../../lib/i18n"

const mois = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"]

/** Reformat the API's ISO, numeric or abbreviated French dates. Leave unknown formats alone. */
export function dateEtudiant(value: string | null | undefined, locale: Locale, intl: string): string {
  if (!value) return "—"
  if (locale === "fr") return value

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const numerique = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value)
  const abrégé = /^(\d{1,2})\s+([\p{L}]+)\.?\s+(\d{4})$/u.exec(value)
  const annee = Number(iso?.[1] ?? numerique?.[3] ?? abrégé?.[3])
  const moisIndex = iso || numerique ? Number(iso?.[2] ?? numerique?.[2]) - 1 : mois.indexOf(abrégé?.[2] ?? "")
  const jour = Number(iso?.[3] ?? numerique?.[1] ?? abrégé?.[1])
  if (!Number.isInteger(annee) || moisIndex < 0 || moisIndex > 11 || !Number.isInteger(jour) || jour < 1 || jour > 31) return value

  const date = new Date(Date.UTC(annee, moisIndex, jour, 12))
  if (date.getUTCMonth() !== moisIndex || date.getUTCDate() !== jour) return value
  return date.toLocaleDateString(intl, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
}

const libellesEtudiant: Readonly<Record<string, string>> = {
  Sportif: "Sports", Culturel: "Culture", Académique: "Academic", Associatif: "Student associations",
  Annonce: "Announcement", Complet: "Full", Passé: "Past", Critique: "Critical",
  Signalé: "Reported", Assigné: "Assigned", Programmé: "Scheduled", Terminé: "Completed",
  Approuvée: "Approved", Refusée: "Rejected", Médiation: "In mediation", Clos: "Closed",
  Conflit: "Dispute", Sécurité: "Safety", Dégât: "Damage", Handicap: "Disability", Santé: "Health",
  "Animal d'assistance": "Assistance animal", Urgence: "Emergency", Endommagé: "Damaged",
  "Hors Cameroun": "Outside Cameroon", Adamaoua: "Adamawa", Centre: "Centre", Est: "East",
  "Extrême-Nord": "Far North", Littoral: "Littoral", Nord: "North", "Nord-Ouest": "Northwest",
  Ouest: "West", Sud: "South", "Sud-Ouest": "Southwest",
  "Licence 1": "Bachelor's year 1", "Licence 2": "Bachelor's year 2", "Licence 3": "Bachelor's year 3",
  "Master 1": "Master's year 1", "Master 2": "Master's year 2", Doctorat: "Doctorate",
  "Lit et sommier": "Bed and bed base", Matelas: "Mattress", Table: "Table", Chaise: "Chair", Armoire: "Wardrobe",
  Ventilateur: "Fan", "Ampoules / éclairage": "Bulbs / lighting", "Prises électriques": "Electrical sockets",
  Robinet: "Tap", "Douche / WC": "Shower / toilet", "Porte et serrure": "Door and lock", "Fenêtre / vitres": "Window / glass",
  Sol: "Floor", "Murs et plafond": "Walls and ceiling", "Clé de la chambre": "Room key",
  "Dépôt du dossier numérique": "Online application submitted",
  "Dossier soumis en ligne via le portail étudiant": "Application submitted online through the student portal",
  "Pièces justificatives contrôlées": "Supporting documents checked",
  "Vérification administrative des documents": "Administrative document review",
  "Dossier transmis en examen": "Application sent for review",
  "Transmis à la commission d'attribution": "Sent to the housing committee",
  "Dossier retenu": "Application approved", "Dossier refusé": "Application rejected",
  "Dossier retenu par la commission": "Application approved by the housing committee",
  "Décision collégiale à la majorité des votes": "Decision by majority vote",
  "Dossier remis à l'état soumis": "Application moved back to submitted",
  "Chambre attribuée": "Room assigned", "Note administrative": "Administrative note",
  "Liste d'attente": "Waiting list", "Pièce téléversée": "Document uploaded",
  "Recours déposé": "Appeal submitted", "Recours rejeté": "Appeal rejected",
  "En attente d'examen par la commission": "Awaiting housing committee review",
  "Paiement reçu": "Payment received", "Paiement confirmé": "Payment confirmed", Paiement: "Payment",
  "Demande de renouvellement": "Renewal application", Renouvellement: "Renewal", "Non-renouvellement": "Non-renewal",
  "Renouvellement ouvert": "Renewals are open",
  "La période de renouvellement est ouverte. Confirmez votre souhait depuis votre espace.": "Renewals are open. Confirm your choice in the student area.",
  "Votre demande sera examinée par la DCOU.": "The DCOU will review your application.",
  "En attente : solde de loyer à régulariser": "Pending: outstanding rent balance",
  "En attente : changement de chambre demandé": "Pending: room change requested",
}

export function libelleEtudiant(value: string, t: (fr: string, en: string) => string, s: (value: string) => string): string {
  const translated = s(value)
  return translated === value && Object.hasOwn(libellesEtudiant, value) ? t(value, libellesEtudiant[value]) : translated
}

export function evenementEtudiant(value: string, t: (fr: string, en: string) => string, s: (value: string) => string): string {
  const attribution = /^(?:Attribution de la chambre ([\w-]+)|Chambre ([\w-]+) attribuée)$/.exec(value)
  if (attribution) return t(value, `Room ${attribution[1] ?? attribution[2]} assigned`)
  const liberation = /^Chambre ([\w-]+) libérée$/.exec(value)
  if (liberation) return t(value, `Room ${liberation[1]} vacated`)
  const dossier = /^Dossier ([\w-]+) : (.+)$/.exec(value)
  if (dossier) return t(value, `Application ${dossier[1]}: ${s(dossier[2])}`)
  const renouvellement = /^Renouvellement : (.+)$/.exec(value)
  if (renouvellement) return t(value, `Renewal: ${s(renouvellement[1])}`)
  const piece = /^Pièce « (.+) » : (.+)$/.exec(value)
  if (piece) return t(value, `${s(piece[1])}: ${s(piece[2])}`)
  const ajout = /^(Ajout|Remplacement) du document « (.+) »$/.exec(value)
  if (ajout) return t(value, `${ajout[1] === "Ajout" ? "Added" : "Replaced"} document “${s(ajout[2])}”`)
  return libelleEtudiant(value, t, s)
}

const erreursConnues: Readonly<Record<string, string>> = {
  "Une erreur inattendue est survenue.": "An unexpected error occurred.",
  "Veuillez vous connecter.": "Please sign in.",
  "Aucun fichier reçu.": "No file received.",
  "Format non accepté (PDF, JPG, PNG, DOCX, XLSX).": "Unsupported file format (PDF, JPG, PNG, DOCX, XLSX).",
  "Fichier vide ou trop volumineux (10 Mo maximum).": "The file is empty or too large (10 MB maximum).",
  "Le contenu du fichier ne correspond pas à son extension.": "The file content does not match its extension.",
  "L’analyse de sécurité a refusé le fichier.": "The security scan rejected the file.",
  "L’analyse de sécurité est indisponible. Réessayez plus tard.": "The security scan is unavailable. Try again later.",
  "La photo 4 × 4 doit être au format JPG ou PNG.": "The 4 × 4 photo must be in JPG or PNG format.",
  "Image illisible ou trop grande. Utilisez un JPG ou PNG de moins de 25 mégapixels.": "The image is unreadable or too large. Use a JPG or PNG under 25 megapixels.",
  "Utilisez une image JPG ou PNG fixe.": "Use a still JPG or PNG image.",
  "Le contenu de la photo ne correspond pas à son extension.": "The photo content does not match the file extension.",
  "La photo 4 × 4 doit être carrée. Recadrez-la ou utilisez le mode caméra.": "The 4 × 4 photo must be square. Crop it or use the camera.",
  "Le fond de la photo ne doit pas être transparent.": "The photo background must not be transparent.",
  "Le fond paraît sombre ou coloré. Reprenez la photo sur un fond blanc, sans ombre marquée.": "The background looks dark or coloured. Retake the photo against a white background without strong shadows.",
  "Le fond clair n’a pas pu être confirmé. Vérifiez le fond et le cadrage avant d’envoyer.": "We couldn't confirm a light background. Check the background and framing before submitting.",
  "La photo n’a pas pu être décodée. Enregistrez-la de nouveau en JPG ou PNG.": "The photo couldn't be read. Save it again as JPG or PNG.",
  "Image illisible. Reprenez le scan en JPG ou PNG, avec davantage de lumière.": "The image is unreadable. Scan again as JPG or PNG with better lighting.",
  "Fichier introuvable.": "File not found.",
  "La lecture automatique n’est pas activée pour cette campagne.": "Automatic document reading is not available for this application round.",
  "Ajoutez une image JPG ou PNG (10 Mo maximum).": "Add a JPG or PNG image (10 MB maximum).",
  "Date de naissance invalide.": "Invalid date of birth.",
  "La date de naissance doit correspondre à celle du compte.": "Use the date of birth on your account.",
  "Le dépôt des dossiers est fermé pour cette campagne.": "Applications are closed for this round.",
  "Vous avez déjà un dossier en cours pour cette campagne.": "You already have an application in progress for this round.",
  "Trop de pièces jointes.": "Too many attachments.",
  "Pièce jointe invalide.": "Invalid attachment.",
  "Fichier invalide.": "Invalid file.",
  "Chaque pièce doit avoir son propre fichier.": "Each supporting document must use its own file.",
  "Une pièce porte déjà cet intitulé.": "A document with this title already exists.",
  "Un dossier attribué n'accepte plus de nouvelles pièces.": "You cannot add documents once a room has been assigned.",
  "Importez la photo depuis la rubrique 4 × 4 pour la faire vérifier.": "Upload the photo under 4 × 4 ID photos so it can be checked.",
  "Importez une photo 4 × 4 vérifiée.": "Upload a verified 4 × 4 photo.",
  "Le recours n'est ouvert qu'aux dossiers refusés.": "You can appeal only if your application was rejected.",
  "Un recours a déjà été déposé pour ce dossier.": "An appeal has already been submitted for this application.",
  "Le recours doit être motivé (30 caractères minimum).": "Explain the grounds for your appeal in at least 30 characters.",
  "Le renouvellement est réservé aux résidents disposant d'une chambre.": "Only residents with an assigned room can renew.",
  "Votre réponse a déjà été enregistrée.": "Your response has already been recorded.",
  "La réinscription à l'université doit être confirmée.": "Confirm that you have re-enrolled at the university.",
  "Une demande est déjà en attente.": "You already have a pending request.",
}

export function messageEtudiant(message: string, t: (fr: string, en: string) => string): string {
  if (Object.hasOwn(erreursConnues, message)) return t(message, erreursConnues[message])
  const code = /^Erreur (\d{3})$/.exec(message)?.[1]
  if (code) return t(message, `Error ${code}`)
  const pixels = /^La photo doit faire au moins (\d+) pixels de côté pour une impression 4 × 4 cm nette\.$/.exec(message)?.[1]
  return pixels ? t(message, `The photo must be at least ${pixels} pixels on each side for a sharp 4 × 4 cm print.`) : message
}

export function erreurEtudiant(error: unknown, t: (fr: string, en: string) => string): string {
  return messageEtudiant(errorMessage(error), t)
}
