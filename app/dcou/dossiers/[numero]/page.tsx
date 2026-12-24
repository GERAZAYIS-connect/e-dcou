"use client"

import { useState } from "react"
import Link from "next/link"
import { recapitulatifPdf } from "@/lib/client/pdf"
import { useParams } from "next/navigation"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { useChambres, useSession } from "@/lib/client/stores"
import { INSTRUCTION } from "@/lib/types"
import { errorMessage } from "@/lib/client/api"
import { useDossiersStore } from "@/lib/dossier-store"
import { useI18n } from "@/lib/i18n/client"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatRouteDate } from "../route-i18n"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import {
  ChevronLeft,
  Phone,
  Mail,
  Cake,
  GraduationCap,
  CalendarDays,
  BedDouble,
  FileCheck2,
  Clock,
  CheckCircle2,
  XCircle,
  Download,
  UserX,
  MessageSquare,
  Send,
  ArrowRight,
  AlertTriangle,
  Eye,
  ShieldCheck,
  MapPin,
} from "lucide-react"

const applicationErrors = new Map([
  ["Une pièce justificative est refusée : le dossier ne peut pas être transmis à la commission.", "A supporting document was rejected. The application cannot be sent to the housing committee."],
  ["Seul un dossier retenu par la commission peut recevoir une chambre.", "Only an application approved by the housing committee can be assigned a room."],
  ["Cette chambre collective n’est pas compatible avec le dossier.", "This shared room is not compatible with the application."],
  ["Pièce introuvable.", "Document not found."],
  ["Aucun recours en attente pour ce dossier.", "There is no pending appeal for this application."],
])

function applicationError(message: string, s: (value: string) => string) {
  const transition = /^Un dossier « (.+) » ne peut pas passer à « (.+) »\.( Libérez d'abord la chambre\.)?$/.exec(message)
  if (transition) return `An application cannot move from “${s(transition[1])}” to “${s(transition[2])}”.${transition[3] ? " Release the room first." : ""}`
  const room = /^La chambre (.+) (n'existe pas dans le registre|est en maintenance|est complète)\.$/.exec(message)
  if (room) {
    const reason = room[2] === "est complète" ? "is full" : room[2] === "est en maintenance" ? "is under maintenance" : "is not listed in the register"
    return `Room ${room[1]} ${reason}.`
  }
  return applicationErrors.get(message) ?? "Please check the application and try again."
}

const auditActions = new Map([
  ["Dépôt du dossier numérique", "Online application submitted"],
  ["Dossier transmis en examen", "Application sent for review"],
  ["Dossier retenu", "Application approved"],
  ["Dossier retenu par la commission", "Application approved by the housing committee"],
  ["Dossier refusé", "Application rejected"],
  ["Dossier remis à l'état soumis", "Application returned to submitted status"],
  ["Chambre attribuée", "Room assigned"],
  ["Note administrative", "Administrative note"],
  ["Pièces justificatives contrôlées", "Supporting documents checked"],
  ["Paiement reçu", "Payment received"],
  ["Recours déposé", "Appeal submitted"],
  ["Recours rejeté", "Appeal rejected"],
  ["Liste d'attente", "Waiting list"],
])

const auditDetails = new Map([
  ["Dossier soumis en ligne via le portail étudiant", "Application submitted online via the student portal"],
  ["Vérification administrative des documents", "Administrative document check"],
  ["Transmis à la commission d'attribution", "Sent to the housing committee"],
  ["Dossier transmis aux membres de la commission d'attribution", "Application sent to the housing committee members"],
  ["Décision collégiale à la majorité des votes", "Committee decision by majority vote"],
  ["En attente d'examen par la commission", "Awaiting review by the housing committee"],
  ["Pièce téléversée", "Document uploaded"],
  ["Non-renouvellement", "Non-renewal"],
])

function auditAction(value: string, s: (value: string) => string) {
  const room = /^Attribution de la chambre (.+)$/.exec(value)
  if (room) return `Room ${room[1]} assigned`
  const released = /^Chambre (.+) libérée$/.exec(value)
  if (released) return `Room ${released[1]} released`
  const document = /^Pièce « (.+) » : (Validé|Refusé)$/.exec(value)
  if (document) return `Document “${s(document[1])}”: ${s(document[2])}`
  const upload = /^(Remplacement|Ajout) du document « (.+) »$/.exec(value)
  if (upload) return `Document “${s(upload[2])}” ${upload[1] === "Ajout" ? "added" : "replaced"}`
  return auditActions.get(value) ?? value
}

type LocalizedMessage = (i18n: ReturnType<typeof useI18n>) => string
type Notification = { type: "success" | "error" | "info"; message: LocalizedMessage; detail?: LocalizedMessage }

export default function DossierDetailPage() {
  const i18n = useI18n()
  const { t, s, intl } = i18n
  const params = useParams()
  const numero = decodeURIComponent(params.numero as string)
  const { dossiers, isLoaded, updateStatus, assignRoom, addNote, updatePieceStatus, traiterRecours } = useDossiersStore()
  const { user } = useSession()
  // La commission consulte le dossier ; seuls l'administrateur et le gestionnaire l'instruisent.
  const instruit = !!user && INSTRUCTION.includes(user.role)
  const { batiments, chambres } = useChambres(instruit)

  // Find the dossier in live store
  const d = dossiers.find((item) => item.numero === numero)

  const [notification, setNotification] = useState<Notification | null>(null)
  
  // Note state
  const [showNote, setShowNote] = useState(false)
  const [noteText, setNoteText] = useState("")

  // Room attribution state
  const [showAttribution, setShowAttribution] = useState(false)
  const [selectedBatiment, setSelectedBatiment] = useState("")
  const [selectedChambre, setSelectedChambre] = useState("")
  const [reponseRecours, setReponseRecours] = useState("")

  // Refusal Modal state
  const [showRefuseModal, setShowRefuseModal] = useState(false)
  const [refusalReason, setRefusalReason] = useState("")

  if (!isLoaded) {
    return (
      <DcouShell title={t("Chargement du dossier…", "Loading application…")} subtitle={t("Veuillez patienter", "Please wait")}>
        <div className="flex items-center justify-center py-16">
          <p className="text-sm text-muted-foreground animate-pulse">{t(`Chargement des données du dossier ${numero}…`, `Loading data for application ${numero}…`)}</p>
        </div>
      </DcouShell>
    )
  }

  if (!d) {
    return (
      <DcouShell title={t("Dossier introuvable", "Application not found")} subtitle={t("Ce numéro de dossier n'existe pas", "This application number does not exist")}>
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <AlertTriangle className="h-12 w-12 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm text-muted-foreground">{t(`Aucun dossier trouvé pour le numéro ${numero}.`, `No application found for number ${numero}.`)}</p>
          <Link
            href="/dcou/dossiers"
            className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2} />
            {t("Retour à la liste des dossiers", "Back to applications")}
          </Link>
        </div>
      </DcouShell>
    )
  }

  const paiementTotal = d.paiement?.total ?? 0
  const paiementPaye = d.paiement?.paye ?? 0
  const pctPaiement = paiementTotal > 0 ? Math.round((paiementPaye / paiementTotal) * 100) : 0
  const formatNumber = (n: number) => n.toLocaleString(t("fr-FR", intl))
  const typeChambre = s(d.typeChambre).toLowerCase()

  const infos = [
    { icon: Phone, label: t("Téléphone", "Phone"), value: d.telephone || "—" },
    { icon: Mail, label: "Email", value: d.email || "—" },
    { icon: Cake, label: t("Date de naissance", "Date of birth"), value: [formatRouteDate(d.dateNaissance || "", intl), d.lieuNaissance].filter(Boolean).join(" · ") || "—" },
    { icon: GraduationCap, label: t("Filière / Niveau", "Programme / Year"), value: `${d.faculte || "—"} · ${d.niveau || "—"}` },
    { icon: CalendarDays, label: t("Année académique", "Academic year"), value: d.anneeAcademique || "—" },
    { icon: MapPin, label: t("Adresse familiale", "Family address"), value: d.adresseFamille || "—" },
  ]

  // Exécute une action serveur puis affiche le résultat (ou le motif du refus).
  const run = async (
    action: () => Promise<unknown>,
    ok: Notification,
  ) => {
    try {
      await action()
      setNotification(ok)
    } catch (e) {
      const detail = errorMessage(e, "fr")
      const english = errorMessage(e, "en")
      setNotification({
        type: "error",
        message: ({ t }) => t("Action impossible", "Action could not be completed"),
        detail: ({ t, s }) => t(detail, english === detail ? applicationError(detail, s) : english),
      })
    }
  }

  const handleEnExamen = () =>
    run(() => updateStatus(d.numero, "En examen", "Dossier transmis aux membres de la commission d'attribution"), {
      type: "info",
      message: ({ t }) => t("Dossier envoyé en commission", "Application sent to the housing committee"),
      detail: ({ t }) => t("Le dossier a été transmis pour vote et délibération.", "The application was sent for deliberation and voting."),
    })

  const handleConfirmRefusal = () => {
    if (!refusalReason.trim()) return
    const motif = refusalReason
    setShowRefuseModal(false)
    setRefusalReason("")
    void run(() => updateStatus(d.numero, "Refusé", motif), {
      type: "error",
      message: ({ t }) => t("Dossier refusé", "Application rejected"),
      detail: ({ t }) => t("Le motif a été consigné dans l'historique et notifié à l'étudiant.", "The reason was recorded in the history and communicated to the student."),
    })
  }

  const handleConfirmAttribution = () => {
    if (!selectedChambre) return
    const chambre = selectedChambre
    setShowAttribution(false)
    setSelectedChambre("")
    void run(() => assignRoom(d.numero, { numero: chambre }), {
      type: "success",
      message: ({ t }) => t("Chambre attribuée", "Room assigned"),
      detail: ({ t }) => t(`Chambre ${chambre} assignée à ${d.nom}.`, `Room ${chambre} was assigned to ${d.nom}.`),
    })
  }

  const handleAddNoteSubmit = () => {
    if (!noteText.trim()) return
    const note = noteText
    setNoteText("")
    setShowNote(false)
    void run(() => addNote(d.numero, note), {
      type: "success",
      message: ({ t }) => t("Note enregistrée", "Note saved"),
      detail: ({ t }) => t("L'observation a été ajoutée à l'historique du dossier.", "The note was added to the application history."),
    })
  }

  const handleRecours = (statut: "Accepté" | "Rejeté") => {
    const reponse = reponseRecours
    setReponseRecours("")
    void run(() => traiterRecours(d.numero, statut, reponse), {
      type: statut === "Accepté" ? "success" : "info",
      message: ({ t, s }) => t(`Recours ${statut.toLowerCase()}`, `Appeal ${s(statut).toLowerCase()}`),
      detail: ({ t }) => statut === "Accepté"
        ? t("Le dossier est renvoyé en examen devant la commission.", "The application has been returned to the housing committee for review.")
        : t("L'étudiant a été notifié.", "The student has been notified."),
    })
  }


  // Chambres pouvant encore accueillir un occupant dans le bâtiment choisi
  const batimentChoisi = selectedBatiment || batiments.find((b) => b.cite === d.cite)?.code || batiments[0]?.code || ""
  const chambresLibres = chambres.filter((c) => c.batiment === batimentChoisi && c.statut === "Disponible")

  return (
    <DcouShell title={t(`Dossier ${d.numero}`, `Application ${d.numero}`)} subtitle={`${d.nom} · ${d.matricule} · ${d.cite}`}>
      {/* Toast Notification */}
      {notification && (
        <ActionNotification
          type={notification.type}
          message={notification.message(i18n)}
          detail={notification.detail?.(i18n)}
          onDismiss={() => setNotification(null)}
          className="mb-4"
        />
      )}

      {/* Fil d'ariane + actions d'impression & export */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/dcou/dossiers"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          {t("Retour à la liste des dossiers", "Back to applications")}
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={`/dcou/dossiers/${d.numero}/fiche`}
            className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-brand"
          >
            {t("Fiche de logement", "Housing form")}
          </Link>
          <button
            onClick={() => recapitulatifPdf(d, t("Bordereau d'instruction de dossier", "Application review sheet"), i18n.locale)}
            aria-label={t("Bordereau (PDF)", "Review summary (PDF)")}
            className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:border-primary/40"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">{t("Bordereau (PDF)", "Review summary (PDF)")}</span>
          </button>
        </div>
      </div>

      {/* En-tête identité */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:flex-row sm:items-center shadow-sm">
        <AvatarInitials initials={d.initiales} photoId={d.photoId} name={d.nom} size="xl" />
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold tracking-tight">{d.nom} {d.prenom || ""}</h2>
            <StatusBadge status={d.statut} showIcon />
          </div>
          <p className="text-sm text-muted-foreground">
            {t("Matricule :", "Student ID:")} <span className="font-medium text-foreground">{d.matricule}</span> · {t("Cité :", "University residence:")} <span className="font-medium text-foreground">{d.cite}</span> · {t(`Chambre ${typeChambre}`, `${s(d.typeChambre)} room`)}
          </p>
        </div>
      </section>

      {/* Barre d'actions administratives */}
      {instruit && (
      <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Actions administratives d'instruction", "Application review actions")}
          </h3>
          <span className="text-xs text-muted-foreground">{t("Statut actuel :", "Current status:")} <strong>{s(d.statut)}</strong></span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <button
            onClick={() => setShowRefuseModal(true)}
            className="flex flex-col items-center gap-2 rounded-2xl border border-border p-3.5 transition-all hover:border-destructive hover:bg-destructive/5 hover:scale-[1.02]"
          >
            <UserX className="h-5 w-5 text-destructive" strokeWidth={2} />
            <span className="text-xs font-semibold text-destructive">{t("Refuser", "Reject")}</span>
          </button>

          <button
            onClick={handleEnExamen}
            className="flex flex-col items-center gap-2 rounded-2xl border border-border p-3.5 transition-all hover:border-primary hover:bg-primary/5 hover:scale-[1.02]"
          >
            <Eye className="h-5 w-5 text-muted-foreground" strokeWidth={2} />
            <span className="text-xs font-semibold">{t("Mettre en examen", "Send for review")}</span>
          </button>

          <button
            onClick={() => setShowAttribution(!showAttribution)}
            className={`flex flex-col items-center gap-2 rounded-2xl border p-3.5 transition-all hover:scale-[1.02] ${
              showAttribution ? "border-primary bg-primary/10" : "border-border hover:border-primary hover:bg-primary/5"
            }`}
          >
            <BedDouble className="h-5 w-5 text-primary" strokeWidth={2} />
            <span className="text-xs font-semibold">{d.chambre ? t("Changer de chambre", "Change room") : t("Choisir une chambre", "Choose a room")}</span>
          </button>
        </div>

        {/* Formulaire d'attribution de chambre */}
        {showAttribution && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">{t(`Attribution d'une chambre à ${d.nom}`, `Assign a room to ${d.nom}`)}</p>
              <span className="text-xs text-muted-foreground">{d.cite}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="assignment-building" className="text-[11px] font-medium uppercase text-muted-foreground">{t("Bâtiment", "Building")}</label>
                <select
                  id="assignment-building"
                  value={batimentChoisi}
                  onChange={(e) => {
                    setSelectedBatiment(e.target.value)
                    setSelectedChambre("")
                  }}
                  className="rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  {batiments.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.nom} · {b.cite} · {s(b.type)} ({t(`${b.total - b.occupe} lits libres`, `${b.total - b.occupe} available beds`)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="assignment-room" className="text-[11px] font-medium uppercase text-muted-foreground">
                  {t(`Chambre disponible (${chambresLibres.length})`, `Available rooms (${chambresLibres.length})`)}
                </label>
                <select
                  id="assignment-room"
                  value={selectedChambre}
                  onChange={(e) => setSelectedChambre(e.target.value)}
                  className="rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium outline-none focus:border-primary"
                >
                  <option value="">{t("Choisir une chambre…", "Choose a room…")}</option>
                  {chambresLibres.map((c) => (
                    <option key={c.numero} value={c.numero}>
                      {c.numero} · {c.bloc} · {c.capacite - c.occupee}/{c.capacite} {t("lit(s) libre(s)", "beds available")}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {t(`Demande de l'étudiant : chambre ${typeChambre}, ${d.cite}.`, `Student's request: ${typeChambre} room, ${d.cite}.`)}
              {d.chambre ? t(` L'attribution actuelle (${d.chambre.numero}) sera remplacée.`, ` The current assignment (${d.chambre.numero}) will be replaced.`) : ""}
            </p>

            <div className="flex gap-2 mt-2">
              <button
                onClick={handleConfirmAttribution}
                disabled={!selectedChambre}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                {t(`Confirmer l'attribution${selectedChambre ? ` de la chambre ${selectedChambre}` : ""}`, selectedChambre ? `Confirm assignment of room ${selectedChambre}` : "Confirm assignment")}
              </button>
              <button
                onClick={() => setShowAttribution(false)}
                className="rounded-full border border-border px-4 py-2.5 text-xs font-medium transition-colors hover:bg-accent"
              >
                {t("Annuler", "Cancel")}
              </button>
            </div>
          </div>
        )}

        {/* Zone de note administrative */}
        <div className="mt-4">
          <button
            onClick={() => setShowNote(!showNote)}
            className="flex w-full items-center gap-2 rounded-2xl border border-border px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent"
          >
            <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
            <span>{t("Ajouter une observation ou note interne", "Add an observation or internal note")}</span>
            <ArrowRight className={`ml-auto h-4 w-4 transition-transform ${showNote ? "rotate-90" : ""}`} strokeWidth={1.75} />
          </button>

          {showNote && (
            <div className="mt-2 flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 animate-in fade-in">
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                aria-label={t("Observation ou note interne", "Observation or internal note")}
                placeholder={t("Ex: Certificat médical conforme. Attente validation du paiement des droits...", "E.g. Medical certificate verified. Awaiting confirmation of fee payment...")}
                rows={3}
                className="resize-none rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition-colors focus:border-primary"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleAddNoteSubmit}
                  disabled={!noteText.trim()}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold ${
                    noteText.trim()
                      ? "bg-primary text-primary-foreground hover:opacity-90"
                      : "bg-primary/40 text-primary-foreground/60 cursor-not-allowed"
                  }`}
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={2} />
                  {t("Enregistrer l'observation", "Save note")}
                </button>
                <button
                  onClick={() => {
                    setShowNote(false)
                    setNoteText("")
                  }}
                  className="rounded-full border border-border px-4 py-2.5 text-xs font-medium transition-colors hover:bg-accent"
                >
                  {t("Annuler", "Cancel")}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
      )}

      {d.recours && (
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Recours de l'étudiant", "Student appeal")}
            </h3>
            <StatusBadge status={d.recours.statut} size="sm" showIcon />
          </div>
          <p className="mt-3 rounded-2xl bg-secondary p-3 text-sm">{d.recours.motif}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("Déposé le", "Submitted on")} {formatRouteDate(d.recours.date, intl)}</p>
          {d.recours.statut === "Déposé" ? (
            <div className="mt-3 flex flex-col gap-2">
              <textarea
                value={reponseRecours}
                onChange={(e) => setReponseRecours(e.target.value)}
                aria-label={t("Réponse motivée de la commission (obligatoire)", "Housing committee response with reasons (required)")}
                placeholder={t("Réponse motivée de la commission (obligatoire)", "Housing committee response with reasons (required)")}
                rows={2}
                className="resize-none rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-primary"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => handleRecours("Accepté")}
                  disabled={!reponseRecours.trim()}
                  className="flex-1 rounded-full bg-primary py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {t("Accepter et renvoyer en examen", "Accept and send back for review")}
                </button>
                <button
                  onClick={() => handleRecours("Rejeté")}
                  disabled={!reponseRecours.trim()}
                  className="flex-1 rounded-full border border-destructive/30 py-2.5 text-xs font-semibold text-destructive disabled:opacity-50"
                >
                  {t("Rejeter le recours", "Reject appeal")}
                </button>
              </div>
            </div>
          ) : (
            d.recours.reponse && <p className="mt-3 text-sm">{t("Réponse :", "Response:")} {d.recours.reponse}</p>
          )}
        </section>
      )}

      {/* Grille principale 2 colonnes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Colonne principale */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          {/* Informations */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Fiche d'identité de l'étudiant", "Student information")}
            </h3>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {infos.map((info) => (
                <div key={info.label} className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                    <info.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <dt className="text-xs text-muted-foreground">{info.label}</dt>
                    <dd className="truncate text-sm font-medium">{info.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>

          {/* Pièces justificatives avec validation interactive */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                <FileCheck2 className="h-4 w-4" strokeWidth={1.75} />
                {t(`Contrôle des pièces justificatives (${d.pieces.length})`, `Supporting document review (${d.pieces.length})`)}
              </h3>
            </div>

            <ul className="flex flex-col gap-2">
              {d.pieces.map((p) => {
                return (
                  <li
                    key={p.nom}
                    className="flex items-center justify-between rounded-2xl border border-border bg-background px-4 py-3"
                  >
                    {p.fileId ? (
                      <a
                        href={`/api/files/${p.fileId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium underline-offset-4 hover:underline"
                        title={p.fichier}
                      >
                        {s(p.nom)}
                      </a>
                    ) : (
                      <span className="text-sm font-medium">{s(p.nom)}</span>
                    )}
                    <div className="flex items-center gap-3">
                      <StatusBadge status={p.statut} size="sm" showIcon />
                      <div className={instruit ? "flex gap-1" : "hidden"}>
                        <button
                          onClick={() =>
                            run(() => updatePieceStatus(d.numero, p.nom, "Validé"), {
                              type: "success",
                              message: ({ t }) => t("Pièce validée", "Document verified"),
                              detail: ({ t, s }) => t(`Le document "${p.nom}" est maintenant validé.`, `The document "${s(p.nom)}" has been verified.`),
                            })
                          }
                          className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                            p.statut === "Validé" ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-primary/10 text-muted-foreground"
                          }`}
                          title={t("Valider cette pièce", "Verify this document")}
                          aria-label={t("Valider cette pièce", "Verify this document")}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                        <button
                          onClick={() =>
                            run(() => updatePieceStatus(d.numero, p.nom, "Refusé"), {
                              type: "error",
                              message: ({ t }) => t("Pièce refusée", "Document rejected"),
                              detail: ({ t, s }) => t(`Le document "${p.nom}" a été marqué comme non recevable.`, `The document "${s(p.nom)}" was marked as unacceptable.`),
                            })
                          }
                          className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                            p.statut === "Refusé" ? "bg-destructive text-destructive-foreground border-destructive" : "border-border hover:bg-destructive/10 text-muted-foreground"
                          }`}
                          title={t("Refuser cette pièce", "Reject this document")}
                          aria-label={t("Refuser cette pièce", "Reject this document")}
                        >
                          <XCircle className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Historique complet du dossier */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <Clock className="h-4 w-4" strokeWidth={1.75} />
              {t(`Journal d'audit & Historique (${d.historique.length})`, `Audit log and history (${d.historique.length})`)}
            </h3>
            <ol className="flex flex-col gap-4">
              {d.historique.map((h, i) => (
                <li key={i} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </div>
                    {i < d.historique.length - 1 ? <div className="my-1 w-px flex-1 bg-border" /> : null}
                  </div>
                  <div className="flex flex-1 flex-col pb-1">
                    <span className="text-sm font-semibold">{t(h.action, auditAction(h.action, s))}</span>
                    {h.detail && <span className="text-xs text-muted-foreground">{t(h.detail, auditDetails.get(h.detail) ?? h.detail)}</span>}
                    <span className="mt-1 text-[11px] text-muted-foreground/70">
                      {formatRouteDate(h.date, intl)} {h.heure ? `· ${h.heure}` : ""}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Colonne latérale */}
        <div className="flex flex-col gap-4">
          {/* Chambre & Hébergement */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <BedDouble className="h-4 w-4" strokeWidth={1.75} />
              {t("Hébergement attribué", "Assigned accommodation")}
            </h3>
            {d.chambre ? (
              <div className="flex flex-col gap-3">
                <div className="rounded-2xl bg-secondary p-4 text-secondary-foreground">
                  <p className="text-2xl font-bold tracking-tight">{t(`Chambre ${d.chambre.numero}`, `Room ${d.chambre.numero}`)}</p>
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {d.chambre.cite} · {d.chambre.batiment} · {d.chambre.niveau}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(`Type : chambre ${typeChambre} (2 places max)`, `Type: ${typeChambre} room (maximum 2 occupants)`)}
                </p>
                <button
                  hidden={!instruit}
                  onClick={() => setShowAttribution(true)}
                  className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-full border border-border py-2 text-xs font-medium hover:bg-accent"
                >
                  {t("Modifier la chambre attribuée", "Change the assigned room")}
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                  {t("Aucune chambre pour le moment. Elle est attribuée automatiquement dès que le dossier est retenu.", "No room has been assigned yet. Room assignment is automatic once the application is approved.")}
                </p>
                <button
                  hidden={!instruit}
                  onClick={() => setShowAttribution(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 shadow-sm"
                >
                  <BedDouble className="h-4 w-4" strokeWidth={2} />
                  {t("Attribuer une chambre maintenant", "Assign a room now")}
                </button>
              </div>
            )}
          </section>

          {/* Paiement & Droits */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Situation Financière", "Payment summary")}
            </h3>
            <div className="flex flex-col gap-3">
              <div className="flex items-end justify-between">
                <span className="text-2xl font-bold tracking-tight">
                  {formatNumber(paiementPaye)}
                </span>
                <span className="text-sm text-muted-foreground">
                  / {formatNumber(paiementTotal)} FCFA
                </span>
              </div>
              <Progress value={pctPaiement} aria-label={t("Pourcentage encaissé", "Percentage collected")} className="h-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{t(`${pctPaiement}% encaissé`, `${pctPaiement}% collected`)}</span>
                <span>{t("Échéance :", "Due date:")} {formatRouteDate(d.paiement?.echeance ?? "—", intl)}</span>
              </div>
              {paiementPaye < paiementTotal && (
                <div className="mt-1 flex items-start gap-2 rounded-2xl bg-destructive/5 p-3 text-xs text-destructive border border-destructive/20">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <p>
                    {t("Solde restant :", "Outstanding balance:")} {formatNumber(paiementTotal - paiementPaye)} FCFA
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Modal de motif de refus */}
      <ModalDialog
        isOpen={showRefuseModal}
        onClose={() => setShowRefuseModal(false)}
        title={t("Motif du refus de dossier", "Reason for rejecting the application")}
        subtitle={t(`Précisez la raison administrative du rejet pour le dossier ${d.numero}`, `Specify the administrative reason for rejecting application ${d.numero}`)}
        footer={
          <>
            <button
              onClick={() => setShowRefuseModal(false)}
              className="rounded-full border border-border px-4 py-2 text-xs font-medium hover:bg-accent"
            >
              {t("Annuler", "Cancel")}
            </button>
            <button
              onClick={handleConfirmRefusal}
              disabled={!refusalReason.trim()}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition-opacity ${
                refusalReason.trim()
                  ? "bg-destructive text-destructive-foreground hover:opacity-90 shadow-sm"
                  : "bg-destructive/40 text-destructive-foreground/60 cursor-not-allowed"
              }`}
            >
              {t("Confirmer le rejet du dossier", "Confirm application rejection")}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3 py-2">
          <label htmlFor="application-refusal-reason" className="text-xs font-medium text-muted-foreground">{t("Motif officiel du rejet *", "Official reason for rejection *")}</label>
          <textarea
            id="application-refusal-reason"
            value={refusalReason}
            onChange={(e) => setRefusalReason(e.target.value)}
            placeholder={t("Ex: Dossier incomplet - Absence du certificat médical légalisé ou quotas dépassés pour la filière...", "E.g. Incomplete application – no certified medical certificate, or the programme quota has been reached...")}
            rows={4}
            className="rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-destructive"
          />
        </div>
      </ModalDialog>
    </DcouShell>
  )
}
