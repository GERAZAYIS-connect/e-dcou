"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { useI18n } from "@/lib/i18n/client"
import { formatRouteDate } from "../dossiers/route-i18n"
import {
  useCommissionStore,
  type CommissionDossierItem,
  type CommissionCritereItem,
} from "@/lib/commission-store"
import {
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  Star,
  X,
  Sliders,
  AlertTriangle,
  UserCheck,
  Search,
  Check,
} from "lucide-react"

const statutStyles: Record<string, string> = {
  "À examiner": "bg-secondary text-secondary-foreground",
  "En délibération": "bg-foreground/10 text-foreground border border-foreground/20",
  Retenu: "bg-brand/15 text-brand dark:text-brand border border-brand/20",
  Refusé: "bg-destructive/10 text-destructive border border-destructive/20",
}

const commissionRoles = new Map([
  ["Président de commission", "Housing committee chair"],
  ["Membre — Affaires sociales", "Member — Social affairs"],
  ["Membre — Logement", "Member — Housing"],
  ["Membre — Scolarité", "Member — Academic affairs"],
  ["Secrétaire de commission", "Housing committee secretary"],
])

const sessionTitles = new Map([
  ["Aucune session", "No session"],
  ["Session 1 — Examen des dossiers prioritaires", "Session 1 — Review of priority applications"],
  ["Session 2 — Dossiers boursiers et situations sociales", "Session 2 — Scholarship and social circumstances applications"],
  ["Session 5 — Recours et cas spéciaux", "Session 5 — Appeals and special cases"],
])

function sessionTitle(value: string) {
  const regular = /^Session ([34]) — Dossiers réguliers \((.+)\)$/.exec(value)
  return regular ? `Session ${regular[1]} — Regular applications (${regular[2]})` : sessionTitles.get(value) ?? value
}

const criterionLabels = new Map([
  ["Statut boursier", "Scholarship status"],
  ["Distance domicile / campus", "Distance from home to campus"],
  ["Année d'étude (priorité L1/M1)", "Year of study (priority for first-year undergraduate and master's students)"],
  ["Situation sociale (handicap, orphelin, soutien de famille)", "Social circumstances (disability, orphanhood, family support responsibilities)"],
  ["Situation sociale (orphelin, soutien de famille)", "Social circumstances (orphanhood, family support responsibilities)"],
  ["Résultats académiques", "Academic results"],
])

const criterionDescriptions = new Map([
  ["Bourse d'État ou aide sociale reconnue", "Government scholarship or recognised social assistance"],
  ["Éloignement du foyer familial par rapport à Yaoundé", "Distance of the family home from Yaoundé"],
  ["Priorité aux primo-entrants de chaque cycle", "Priority for students entering each degree cycle for the first time"],
  ["Vulnérabilité reconnue par le service social", "Vulnerability recognised by the social services team"],
  ["Moyenne de l'année précédente (non renseignée à ce jour)", "Average grade from the previous year (not yet provided)"],
])

const voteErrors = new Map([
  ["La session active n'est pas en cours : les votes sont fermés.", "The active session is not in progress, so voting is closed."],
  ["Votre compte n'est rattaché à aucun membre de la commission.", "Your account is not linked to any housing committee member."],
  ["Vous ne pouvez voter qu'en votre nom.", "You can only vote in your own name."],
  ["Seul un dossier transmis et en examen peut être délibéré.", "Only an application sent to the housing committee and under review can be considered."],
])

function voteError(message: string) {
  const absent = /^(.+) n'a pas émargé : son vote ne peut pas être enregistré\.$/.exec(message)
  if (absent) return `${absent[1]} has not been marked present, so the vote cannot be recorded.`
  const quorum = /^Quorum non atteint \((\d+\/\d+) membres présents\)\.$/.exec(message)
  if (quorum) return `Quorum not met (${quorum[1]} members present).`
  return voteErrors.get(message) ?? "The vote could not be recorded."
}

function ScoreBadge({ note }: { note: number }) {
  const color = note >= 75 ? "text-brand font-bold" : note >= 50 ? "text-foreground font-semibold" : "text-amber-600"
  return (
    <div className="flex items-center gap-1.5 font-semibold tabular-nums">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
      <span className={color}>{note}/100</span>
    </div>
  )
}

/**
 * Formulaire de Vote Électronique par Dossier
 */
function VoteForm({
  dossier,
  onClose,
}: {
  dossier: CommissionDossierItem
  onClose: () => void
}) {
  const { t, s } = useI18n()
  const { castVote, membres } = useCommissionStore()
  const moi = membres.find((m) => m.estMoi)

  const [note, setNote] = useState(4)
  const [decision, setDecision] = useState<"Retenu" | "Refusé">("Retenu")
  const [commentaire, setCommentaire] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const [erreur, setErreur] = useState("")

  const handleSubmit = async () => {
    setErreur("")
    try {
      await castVote(dossier.numero, { decision, note, commentaire })
      setSubmitted(true)
      setTimeout(onClose, 1200)
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Vote refusé")
    }
  }

  if (submitted) {
    return (
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-brand/10 border border-brand/20 px-4 py-3 text-brand dark:text-brand animate-in fade-in zoom-in-95">
        <CheckCircle2 className="h-5 w-5 shrink-0" />
        <div className="flex flex-col">
          <span className="text-sm font-semibold">{t("Vote enregistré avec succès !", "Vote recorded successfully!")}</span>
          <span className="text-xs opacity-90">
            {t(`Dossier ${dossier.nom} · Décision : ${decision} (${note}/5 étoiles)`, `Application for ${dossier.nom} · Decision: ${s(decision)} (${note}/5 stars)`)}
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      <div className="mb-3 flex items-center gap-2 border-b border-border/60 pb-2.5">
        <AvatarInitials initials={dossier.initiales} photoId={dossier.photoId} name={dossier.nom} size="sm" />
        <div>
          <p className="text-sm font-semibold text-foreground">{t(`Délibération : ${dossier.nom}`, `Deliberation: ${dossier.nom}`)}</p>
          <p className="text-[11px] text-muted-foreground">{dossier.matricule} · {dossier.faculte}</p>
        </div>
      </div>

      <div className="mb-3 grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Identité du membre votant, déduite du compte connecté */}
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">{t("Membre votant", "Voting member")}</label>
          {moi ? (
            <div className="rounded-xl border border-border bg-secondary/40 px-3 py-2 text-xs">
              <span className="font-semibold text-foreground">{moi.nom}</span>
              <span className="block text-[11px] text-muted-foreground">
                {t(moi.role, commissionRoles.get(moi.role) ?? s(moi.role))} · {s(moi.presence)}
              </span>
            </div>
          ) : (
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {t("Votre compte n'est rattaché à aucun membre de la commission.", "Your account is not linked to any housing committee member.")}
            </p>
          )}
        </div>

        {/* Note /5 étoiles */}
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">{t("Appréciation (/5 étoiles)", "Rating (out of 5 stars)")}</label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={t(`Note de ${n} sur 5`, `Rate ${n} out of 5`)}
                aria-pressed={note === n}
                onClick={() => setNote(n)}
                className={`flex h-8 flex-1 items-center justify-center rounded-xl text-xs font-bold transition-all ${
                  note >= n
                    ? "bg-amber-400/20 text-amber-600 border border-amber-400/40"
                    : "bg-secondary text-muted-foreground border border-transparent"
                }`}
              >
                ★ {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Décision du vote */}
      <div className="mb-3">
        <label className="mb-1 block text-xs font-medium text-muted-foreground">{t("Décision collégiale", "Committee decision")}</label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setDecision("Retenu")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition-all border ${
              decision === "Retenu"
                ? "bg-brand text-white border-brand shadow-sm"
                : "border-border bg-secondary/50 text-muted-foreground hover:bg-secondary"
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {t("Favorable (Retenu)", "In favour (Approve)")}
          </button>
          <button
            type="button"
            onClick={() => setDecision("Refusé")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition-all border ${
              decision === "Refusé"
                ? "bg-destructive text-destructive-foreground border-destructive shadow-sm"
                : "border-border bg-secondary/50 text-muted-foreground hover:bg-secondary"
            }`}
          >
            <XCircle className="h-4 w-4" />
            {t("Défavorable (Refusé)", "Against (Reject)")}
          </button>
        </div>
      </div>

      {/* Commentaire de justification */}
      <div className="mb-3">
        <label htmlFor="vote-comment" className="mb-1 block text-xs font-medium text-muted-foreground">{t("Justification / Observations", "Reasons / Comments")}</label>
        <textarea
          id="vote-comment"
          value={commentaire}
          onChange={(e) => setCommentaire(e.target.value)}
          placeholder={t("Ex: Étudiant boursier prioritaire, foyer familial éloigné, dossier conforme...", "E.g. Priority scholarship student, family home far away, application meets requirements...")}
          rows={2}
          className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />
      </div>

      {/* Historique des votes existants sur ce dossier */}
      {dossier.votes.length > 0 && (
        <div className="mb-3 rounded-xl bg-secondary/40 p-2.5 border border-border/50 text-xs">
          <span className="font-semibold text-[11px] text-muted-foreground block mb-1.5">
            {t(`Votes déjà exprimés (${dossier.votes.length}) :`, `Votes already cast (${dossier.votes.length}):`)}
          </span>
          <div className="flex flex-col gap-1.5">
            {dossier.votes.map((v) => (
              <div key={v.id} className="flex items-center justify-between text-[11px] bg-card p-1.5 rounded-lg border border-border/40">
                <span className="font-medium">{v.membreNom}</span>
                <div className="flex items-center gap-2">
                  <span className="text-amber-500 font-bold">★ {v.note}/5</span>
                  <Badge className={`text-[10px] py-0 border-0 ${statutStyles[v.decision]}`}>{s(v.decision)}</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary"
        >
          {t("Annuler", "Cancel")}
        </button>
        {erreur && <p className="mb-2 text-xs font-medium text-destructive">{t(erreur, voteError(erreur))}</p>}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!moi}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("Valider et Enregistrer mon Vote", "Confirm and record my vote")}
        </button>
      </div>
    </div>
  )
}

/**
 * Modal de Paramétrage des Critères et Coefficients de Sélection
 */
function CriteriaConfigModal({
  criteres,
  onClose,
  onSave,
}: {
  criteres: CommissionCritereItem[]
  onClose: () => void
  onSave: (updated: CommissionCritereItem[]) => void
}) {
  const { t } = useI18n()
  const [items, setItems] = useState<CommissionCritereItem[]>(criteres)

  const handlePoidsChange = (id: string, newPoids: number) => {
    setItems((prev) =>
      prev.map((c) => (c.id === id ? { ...c, poids: Math.max(0, Math.min(100, newPoids)) } : c))
    )
  }

  const handleToggleActive = (id: string) => {
    setItems((prev) =>
      prev.map((c) => (c.id === id ? { ...c, actif: !c.actif } : c))
    )
  }

  const totalPoids = items.filter((c) => c.actif).reduce((acc, c) => acc + c.poids, 0)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95">
        <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-foreground">{t("Paramétrage des Critères d'Attribution", "Room assignment criteria settings")}</h3>
              <p className="text-xs text-muted-foreground">{t("Pondération des critères pour le calcul automatique du score", "Set criterion weights for automatic scoring")}</p>
            </div>
          </div>
          <button onClick={onClose} aria-label={t("Fermer", "Close")} className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Total Weight Warning */}
        <div className={`mb-4 flex items-center justify-between rounded-2xl p-3 text-xs font-medium border ${
          totalPoids === 100
            ? "bg-brand/10 border-brand/20 text-brand"
            : "bg-amber-500/10 border-amber-500/20 text-amber-600"
        }`}>
          <div className="flex items-center gap-2">
            {totalPoids === 100 ? <Check className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            <span>{t("Total des coefficients :", "Total weight:")} <strong className="text-sm">{totalPoids}%</strong></span>
          </div>
          <span className="text-[11px] opacity-80">{totalPoids === 100 ? t("Parfaitement équilibré", "Balanced") : t("Doit égaler 100%", "Must equal 100%")}</span>
        </div>

        <div className="flex flex-col gap-3.5 max-h-[340px] overflow-y-auto pr-1">
          {items.map((c) => (
            <div key={c.id} className="flex flex-col gap-1.5 p-3 rounded-2xl border border-border bg-secondary/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label={t(c.critere, criterionLabels.get(c.critere) ?? c.critere)}
                    checked={c.actif}
                    onChange={() => handleToggleActive(c.id)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                  />
                  <span className={`text-xs font-semibold ${c.actif ? "text-foreground" : "text-muted-foreground line-through"}`}>
                    {t(c.critere, criterionLabels.get(c.critere) ?? c.critere)}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    aria-label={t(`Coefficient : ${c.critere}`, `Weight: ${criterionLabels.get(c.critere) ?? c.critere}`)}
                    disabled={!c.actif}
                    value={c.poids}
                    onChange={(e) => handlePoidsChange(c.id, Number(e.target.value))}
                    className="w-14 rounded-lg border border-border bg-background px-2 py-1 text-center text-xs font-bold"
                  />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">{c.description && t(c.description, criterionDescriptions.get(c.description) ?? c.description)}</p>
              {c.actif && (
                <input
                  type="range"
                  aria-label={t(`Coefficient : ${c.critere}`, `Weight: ${criterionLabels.get(c.critere) ?? c.critere}`)}
                  min="0"
                  max="100"
                  step="5"
                  value={c.poids}
                  onChange={(e) => handlePoidsChange(c.id, Number(e.target.value))}
                  className="h-1.5 w-full accent-primary cursor-pointer"
                />
              )}
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-border pt-3">
          <button onClick={onClose} className="rounded-xl px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary">
            {t("Annuler", "Cancel")}
          </button>
          <button
            onClick={() => {
              onSave(items)
              onClose()
            }}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 shadow-sm"
          >
            {t("Sauvegarder et Recalculer les Scores", "Save and recalculate scores")}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function CommissionPage() {
  const { t, s, intl, locale } = useI18n()
  const {
    sessions,
    activeSessionId,
    activeSession,
    dossiers,
    membres,
    criteres,
    stats,
    switchSession,
    toggleMemberPresence,
    updateCriteriaWeights,
    exportCommissionPV,
  } = useCommissionStore()

  const [voteOpen, setVoteOpen] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedFilter, setSelectedFilter] = useState<string>("Tous")
  const [showConfigModal, setShowConfigModal] = useState(false)
  const [presenceCible, setPresenceCible] = useState<{ id: string; nom: string; actuel: string } | null>(null)

  // Filtrage des dossiers
  const filteredDossiers = dossiers.filter((d) => {
    const matchesSearch =
      d.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.matricule.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.faculte.toLowerCase().includes(searchTerm.toLowerCase())

    if (!matchesSearch) return false

    if (selectedFilter === "Tous") return true
    if (selectedFilter === "Boursiers") return d.boursier
    if (selectedFilter === "Handicap") return d.handicap
    return d.statut === selectedFilter
  })
  const voteDossier = voteOpen ? dossiers.find((d) => d.numero === voteOpen) : undefined
  const filterLabel = (filter: string) => {
    if (filter === "Tous") return t("Tous", "All")
    if (filter === "Boursiers") return t("Boursiers", "Scholarship students")
    if (filter === "Handicap") return t("Handicap", "Disability")
    return s(filter)
  }
  const distanceLabel = (distance: string) => distance === "Non renseignée" ? t("Non renseignée", "Not provided") : distance
  const nextPresence = presenceCible?.actuel === "Présent" ? "Absent" : "Présent"

  return (
    <DcouShell
      title={t("Commission d'Attribution & Délibération Numérique", "Housing committee and online deliberation")}
      subtitle={`${t(activeSession.titre, sessionTitle(activeSession.titre))} · ${formatRouteDate(activeSession.date, intl)} (${activeSession.heure})`}
    >
      {/* Session Header Bar with Interactive Switcher & Quorum Status */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground font-bold text-lg shadow-sm">
            🏛️
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-foreground">{t(activeSession.titre, sessionTitle(activeSession.titre))}</span>
              <Badge
                className={`text-[10px] border-0 ${
                  activeSession.statut === "En cours"
                    ? "bg-foreground/15 text-foreground"
                    : activeSession.statut === "Clôturée"
                    ? "bg-secondary text-secondary-foreground"
                    : "bg-amber-500/15 text-amber-600"
                }`}
              >
                {s(activeSession.statut)}
              </Badge>
              <Badge
                className={`text-[10px] border-0 flex items-center gap-1 ${
                  activeSession.quorum
                    ? "bg-brand/15 text-brand dark:text-brand"
                    : "bg-destructive/15 text-destructive"
                }`}
              >
                <UserCheck className="h-3 w-3" />
                {activeSession.quorum ? t("Quorum Atteint", "Quorum met") : t("Quorum Non Atteint", "Quorum not met")} ({activeSession.membresPresents}/{activeSession.membresTotaux})
              </Badge>
            </div>
            <span className="text-xs text-muted-foreground mt-0.5">
              {t("Séance officielle de délibération des demandes de logements universitaires UY1", "Official session to review applications for UY1 university residences")}
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Session Selector */}
          <select
            aria-label={t("Session de la commission", "Housing committee session")}
            value={activeSessionId}
            onChange={(e) => switchSession(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.id} : {t(session.titre, sessionTitle(session.titre)).substring(0, 32)}... ({s(session.statut)})
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowConfigModal(true)}
            aria-label={t("Critères", "Criteria")}
            className="flex items-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary transition-colors"
          >
            <Sliders className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("Critères", "Criteria")}</span>
          </button>

          <button
            onClick={() => exportCommissionPV(locale)}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90 transition-opacity"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t("Exporter PV (PDF signé)", "Export minutes (signed PDF)")}</span>
          </button>
        </div>
      </div>

      {/* KPIs Grid */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 mb-6">
        {[
          { icon: Clock, label: s("À examiner"), valeur: stats.aExaminer, sub: t("dossiers en attente", "pending applications"), color: "text-muted-foreground" },
          { icon: Clock, label: s("En délibération"), valeur: stats.enDeliberation, sub: t("votes en cours", "voting in progress"), color: "text-foreground" },
          { icon: CheckCircle2, label: t("Retenus (Admis)", "Approved"), valeur: stats.retenus, sub: t("demandes approuvées", "approved applications"), color: "text-brand" },
          { icon: XCircle, label: t("Refusés", "Rejected"), valeur: stats.refuses, sub: t("dossiers rejetés", "rejected applications"), color: "text-destructive" },
        ].map((k) => (
          <div key={k.label} className="rounded-3xl border border-border bg-card p-4 lg:p-5 shadow-xs">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium">{k.label}</span>
              <k.icon className={`h-4 w-4 ${k.color}`} strokeWidth={2} />
            </div>
            <p className={`mt-2 text-2xl font-bold tracking-tight lg:text-3xl ${k.color}`}>{k.valeur}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{k.sub}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Column: Dossiers Table with Live Deliberation */}
        <section className="flex flex-col gap-3 lg:col-span-2">
          {/* Filter and Search Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card p-3 rounded-2xl border border-border shadow-xs">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                aria-label={t("Rechercher une candidature", "Search applicants")}
                placeholder={t("Rechercher un candidat, matricule, faculté...", "Search by applicant, student ID or faculty...")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl bg-background pl-9 pr-3 py-1.5 text-xs outline-none border border-border focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {["Tous", "En délibération", "Retenu", "Refusé", "Boursiers", "Handicap"].map((filter) => (
                <button
                  key={filter}
                  onClick={() => setSelectedFilter(filter)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-all ${
                    selectedFilter === filter
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground border border-border"
                  }`}
                >
                  {filterLabel(filter)}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block shadow-xs">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground bg-secondary/30">
                  <th className="px-5 py-3.5 font-semibold">{t("Candidat", "Applicant")}</th>
                  <th className="px-5 py-3.5 font-semibold">{t("Critères Sociaux", "Social criteria")}</th>
                  <th className="px-5 py-3.5 font-semibold">{t("Score Calculé", "Calculated score")}</th>
                  <th className="px-5 py-3.5 font-semibold">{t("Décision Collégiale", "Committee decision")}</th>
                  <th className="px-5 py-3.5 font-semibold text-right">{t("Action", "Action")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredDossiers.map((d) => (
                  <tr key={d.numero} className="group border-b border-border last:border-0 transition-colors hover:bg-accent/40">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <AvatarInitials initials={d.initiales} photoId={d.photoId} name={d.nom} size="sm" />
                        <div className="flex flex-col">
                          <span className="font-semibold text-foreground">{d.nom}</span>
                          <span className="text-xs text-muted-foreground">{d.matricule} · {d.faculte}</span>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5 text-xs text-muted-foreground">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-block h-1.5 w-1.5 rounded-full ${d.boursier ? "bg-brand" : "bg-muted-foreground"}`} />
                          <span className={d.boursier ? "font-medium text-brand" : ""}>
                            {d.boursier ? t("Boursier d'État", "Government scholarship recipient") : t("Non boursier", "No scholarship")}
                          </span>
                        </div>
                        <span className="text-[11px] opacity-80">{distanceLabel(d.distance)}</span>
                        {d.handicap && (
                          <span className="text-[10px] font-bold text-foreground">{t("Priorité médicale / Handicap", "Medical priority / Disability")}</span>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <ScoreBadge note={d.note} />
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex flex-col gap-1">
                        <Badge className={`border text-xs w-fit ${statutStyles[d.statut]}`}>{s(d.statut)}</Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {d.votes.length} {t("vote(s) exprimé(s)", d.votes.length === 1 ? "vote cast" : "votes cast")}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => setVoteOpen(voteOpen === d.numero ? null : d.numero)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all border ${
                          voteOpen === d.numero
                            ? "bg-secondary text-foreground border-border"
                            : "bg-primary text-primary-foreground border-primary hover:opacity-90 shadow-xs"
                        }`}
                      >
                        {voteOpen === d.numero ? t("Fermer", "Close") : t("Délibérer", "Deliberate")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile List */}
          <ul className="flex flex-col gap-2.5 lg:hidden">
            {filteredDossiers.map((d) => (
              <li key={d.numero} className="flex flex-col rounded-2xl border border-border bg-card p-3.5 shadow-xs">
                <div className="flex items-center gap-3">
                  <AvatarInitials initials={d.initiales} photoId={d.photoId} name={d.nom} size="md" />
                  <div className="flex flex-1 flex-col">
                    <span className="text-sm font-semibold text-foreground">{d.nom}</span>
                    <span className="text-xs text-muted-foreground">{d.matricule} · {d.faculte}</span>
                  </div>
                  <Badge className={`text-[10px] border ${statutStyles[d.statut]}`}>{s(d.statut)}</Badge>
                </div>

                <div className="my-2 flex items-center justify-between border-t border-border/50 pt-2 text-xs">
                  <ScoreBadge note={d.note} />
                  <span className="text-muted-foreground">{d.boursier ? t("✓ Boursier", "✓ Scholarship recipient") : t("Non boursier", "No scholarship")} · {distanceLabel(d.distance)}</span>
                </div>

                <button
                  onClick={() => setVoteOpen(voteOpen === d.numero ? null : d.numero)}
                  className="w-full rounded-xl bg-primary py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  {voteOpen === d.numero ? t("Fermer le formulaire", "Close form") : t("Délibérer / Voter", "Deliberate / Vote")}
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Lateral Sidebar: Members Presence & Selection Criteria */}
        <div className="flex flex-col gap-4">
          {/* Members Presence & Quorum Panel */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-foreground">
                <Users className="h-4 w-4 text-primary" />
                {t("Membres de la Commission", "Housing committee members")}
              </h3>
              <span className="text-xs font-bold text-primary">
                {membres.filter((m) => m.presence === "Présent").length}/{membres.length}
              </span>
            </div>

            <p className="text-[11px] text-muted-foreground my-2">
              {t("Cliquez sur le statut d'un membre pour modifier son émargement :", "Select a member's status to update their attendance:")}
            </p>

            <ul className="flex flex-col gap-2.5">
              {membres.map((m) => (
                <li key={m.id} className="flex items-center justify-between p-2 rounded-2xl bg-secondary/30 border border-border/50">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-foreground text-background text-xs font-bold">
                      {m.initiales}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-foreground leading-tight">{m.nom}</span>
                      <span className="text-[10px] text-muted-foreground">{t(m.role, commissionRoles.get(m.role) ?? s(m.role))}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setPresenceCible({ id: m.id, nom: m.nom, actuel: m.presence })}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-all border ${
                      m.presence === "Présent"
                        ? "bg-brand/15 text-brand dark:text-brand border-brand/30"
                        : "bg-secondary text-muted-foreground border-border hover:text-foreground"
                    }`}
                  >
                    {m.presence === "Présent" ? `✓ ${s("Présent")}` : `✗ ${s("Absent")}`}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Selection Criteria Weightings */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                {t("Critères & Coefficients", "Criteria and weights")}
              </h3>
              <button
                onClick={() => setShowConfigModal(true)}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                {t("Modifier", "Edit")}
              </button>
            </div>

            <ul className="mt-3 flex flex-col gap-3">
              {criteres.map((c) => (
                <li key={c.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={c.actif ? "font-semibold text-foreground" : "text-muted-foreground line-through"}>
                      {t(c.critere, criterionLabels.get(c.critere) ?? c.critere)}
                    </span>
                    <span className="font-bold text-primary">{c.actif ? `${c.poids}%` : t("Inactif", "Inactive")}</span>
                  </div>
                  {c.actif && <Progress value={c.poids} aria-label={t(c.critere, criterionLabels.get(c.critere) ?? c.critere)} className="h-1.5" />}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Modal de Configuration des Critères */}
      {showConfigModal && (
        <CriteriaConfigModal
          criteres={criteres}
          onClose={() => setShowConfigModal(false)}
          onSave={updateCriteriaWeights}
        />
      )}

      <ModalDialog
        isOpen={!!voteDossier}
        onClose={() => setVoteOpen(null)}
        title={t("Délibération du dossier", "Application deliberation")}
        subtitle={t("Vote électronique nominatif des membres de la commission", "Online voting with each housing committee member's vote on record")}
        maxWidth="lg"
      >
        {voteDossier && <VoteForm dossier={voteDossier} onClose={() => setVoteOpen(null)} />}
      </ModalDialog>
      <ModalDialog
        isOpen={!!presenceCible}
        onClose={() => setPresenceCible(null)}
        title={t("Modifier l'émargement", "Update attendance")}
        subtitle={presenceCible ? t(`${presenceCible.nom} · actuellement ${presenceCible.actuel}`, `${presenceCible.nom} · currently ${s(presenceCible.actuel)}`) : undefined}
        maxWidth="sm"
      >
        {presenceCible && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              {t("Confirmez le passage de", "Confirm changing")} <strong className="text-foreground">{presenceCible.nom}</strong>{t(" à ", "'s attendance to ")}
              <strong className="text-foreground">{s(nextPresence)}</strong>{t(". Cela recalcule le quorum de la session.", ". The session quorum will be recalculated.")}
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPresenceCible(null)} className="rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary">{t("Annuler", "Cancel")}</button>
              <button
                onClick={() => {
                  void toggleMemberPresence(presenceCible.id, nextPresence)
                  setPresenceCible(null)
                }}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
              >
                {t("Confirmer", "Confirm")}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </DcouShell>
  )
}
