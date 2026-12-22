"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { ModalDialog } from "@/components/shared/modal-dialog"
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
  Filter,
  Check,
  Building2,
  FileCheck,
  Sparkles,
} from "lucide-react"

const statutStyles: Record<string, string> = {
  "À examiner": "bg-secondary text-secondary-foreground",
  "En délibération": "bg-foreground/10 text-foreground border border-foreground/20",
  Retenu: "bg-brand/15 text-brand dark:text-brand border border-brand/20",
  Refusé: "bg-destructive/10 text-destructive border border-destructive/20",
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
          <span className="text-sm font-semibold">Vote enregistré avec succès !</span>
          <span className="text-xs opacity-90">
            Dossier {dossier.nom} · Décision : {decision} ({note}/5 étoiles)
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      <div className="mb-3 flex items-center justify-between border-b border-border/60 pb-2.5">
        <div className="flex items-center gap-2">
          <AvatarInitials initials={dossier.initiales} photoId={dossier.photoId} name={dossier.nom} size="sm" />
          <div>
            <p className="text-sm font-semibold text-foreground">Délibération : {dossier.nom}</p>
            <p className="text-[11px] text-muted-foreground">{dossier.matricule} · {dossier.faculte}</p>
          </div>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-3 grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Identité du membre votant, déduite du compte connecté */}
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Membre votant</label>
          {moi ? (
            <div className="rounded-xl border border-border bg-secondary/40 px-3 py-2 text-xs">
              <span className="font-semibold text-foreground">{moi.nom}</span>
              <span className="block text-[11px] text-muted-foreground">
                {moi.role} · {moi.presence}
              </span>
            </div>
          ) : (
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              Votre compte n&apos;est rattaché à aucun membre de la commission.
            </p>
          )}
        </div>

        {/* Note /5 étoiles */}
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Appréciation (/5 étoiles)</label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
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
        <label className="mb-1 block text-xs font-medium text-muted-foreground">Décision collégiale</label>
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
            Favorable (Retenu)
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
            Défavorable (Refusé)
          </button>
        </div>
      </div>

      {/* Commentaire de justification */}
      <div className="mb-3">
        <label className="mb-1 block text-xs font-medium text-muted-foreground">Justification / Observations</label>
        <textarea
          value={commentaire}
          onChange={(e) => setCommentaire(e.target.value)}
          placeholder="Ex: Étudiant boursier prioritaire, foyer familial éloigné, dossier conforme..."
          rows={2}
          className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />
      </div>

      {/* Historique des votes existants sur ce dossier */}
      {dossier.votes.length > 0 && (
        <div className="mb-3 rounded-xl bg-secondary/40 p-2.5 border border-border/50 text-xs">
          <span className="font-semibold text-[11px] text-muted-foreground block mb-1.5">
            Votes déjà exprimés ({dossier.votes.length}) :
          </span>
          <div className="flex flex-col gap-1.5">
            {dossier.votes.map((v) => (
              <div key={v.id} className="flex items-center justify-between text-[11px] bg-card p-1.5 rounded-lg border border-border/40">
                <span className="font-medium">{v.membreNom}</span>
                <div className="flex items-center gap-2">
                  <span className="text-amber-500 font-bold">★ {v.note}/5</span>
                  <Badge className={`text-[10px] py-0 border-0 ${statutStyles[v.decision]}`}>{v.decision}</Badge>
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
          Annuler
        </button>
        {erreur && <p className="mb-2 text-xs font-medium text-destructive">{erreur}</p>}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!moi}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          Valider et Enregistrer mon Vote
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
              <h3 className="text-base font-semibold text-foreground">Paramétrage des Critères d&apos;Attribution</h3>
              <p className="text-xs text-muted-foreground">Pondération des critères pour le calcul automatique du score</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary">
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
            <span>Total des coefficients : <strong className="text-sm">{totalPoids}%</strong></span>
          </div>
          <span className="text-[11px] opacity-80">{totalPoids === 100 ? "Parfaitement équilibré" : "Doit égaler 100%"}</span>
        </div>

        <div className="flex flex-col gap-3.5 max-h-[340px] overflow-y-auto pr-1">
          {items.map((c) => (
            <div key={c.id} className="flex flex-col gap-1.5 p-3 rounded-2xl border border-border bg-secondary/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={c.actif}
                    onChange={() => handleToggleActive(c.id)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                  />
                  <span className={`text-xs font-semibold ${c.actif ? "text-foreground" : "text-muted-foreground line-through"}`}>
                    {c.critere}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    disabled={!c.actif}
                    value={c.poids}
                    onChange={(e) => handlePoidsChange(c.id, Number(e.target.value))}
                    className="w-14 rounded-lg border border-border bg-background px-2 py-1 text-center text-xs font-bold"
                  />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">{c.description}</p>
              {c.actif && (
                <input
                  type="range"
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
            Annuler
          </button>
          <button
            onClick={() => {
              onSave(items)
              onClose()
            }}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 shadow-sm"
          >
            Sauvegarder et Recalculer les Scores
          </button>
        </div>
      </div>
    </div>
  )
}

export default function CommissionPage() {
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

  return (
    <DcouShell
      title="Commission d'Attribution & Délibération Numérique"
      subtitle={`${activeSession.titre} · ${activeSession.date} (${activeSession.heure})`}
    >
      {/* Session Header Bar with Interactive Switcher & Quorum Status */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground font-bold text-lg shadow-sm">
            🏛️
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-foreground">{activeSession.titre}</span>
              <Badge
                className={`text-[10px] border-0 ${
                  activeSession.statut === "En cours"
                    ? "bg-foreground/15 text-foreground"
                    : activeSession.statut === "Clôturée"
                    ? "bg-secondary text-secondary-foreground"
                    : "bg-amber-500/15 text-amber-600"
                }`}
              >
                {activeSession.statut}
              </Badge>
              <Badge
                className={`text-[10px] border-0 flex items-center gap-1 ${
                  activeSession.quorum
                    ? "bg-brand/15 text-brand dark:text-brand"
                    : "bg-destructive/15 text-destructive"
                }`}
              >
                <UserCheck className="h-3 w-3" />
                {activeSession.quorum
                  ? `Quorum Atteint (${activeSession.membresPresents}/${activeSession.membresTotaux})`
                  : `Quorum Non Atteint (${activeSession.membresPresents}/${activeSession.membresTotaux})`}
              </Badge>
            </div>
            <span className="text-xs text-muted-foreground mt-0.5">
              Séance officielle de délibération des demandes de logements universitaires UY1
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Session Selector */}
          <select
            value={activeSessionId}
            onChange={(e) => switchSession(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} : {s.titre.substring(0, 32)}... ({s.statut})
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowConfigModal(true)}
            className="flex items-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary transition-colors"
          >
            <Sliders className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Critères</span>
          </button>

          <button
            onClick={exportCommissionPV}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90 transition-opacity"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Exporter PV (PDF signé)</span>
          </button>
        </div>
      </div>

      {/* KPIs Grid */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 mb-6">
        {[
          { icon: Clock, label: "À examiner", valeur: stats.aExaminer, sub: "dossiers en attente", color: "text-muted-foreground" },
          { icon: Clock, label: "En délibération", valeur: stats.enDeliberation, sub: "votes en cours", color: "text-foreground" },
          { icon: CheckCircle2, label: "Retenus (Admis)", valeur: stats.retenus, sub: "demandes approuvées", color: "text-brand" },
          { icon: XCircle, label: "Refusés", valeur: stats.refuses, sub: "dossiers rejetés", color: "text-destructive" },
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
                placeholder="Rechercher un candidat, matricule, faculté..."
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
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block shadow-xs">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground bg-secondary/30">
                  <th className="px-5 py-3.5 font-semibold">Candidat</th>
                  <th className="px-5 py-3.5 font-semibold">Critères Sociaux</th>
                  <th className="px-5 py-3.5 font-semibold">Score Calculé</th>
                  <th className="px-5 py-3.5 font-semibold">Décision Collégiale</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Action</th>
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
                            {d.boursier ? "Boursier d'État" : "Non boursier"}
                          </span>
                        </div>
                        <span className="text-[11px] opacity-80">{d.distance}</span>
                        {d.handicap && (
                          <span className="text-[10px] font-bold text-foreground">Priorité médicale / Handicap</span>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <ScoreBadge note={d.note} />
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex flex-col gap-1">
                        <Badge className={`border text-xs w-fit ${statutStyles[d.statut]}`}>{d.statut}</Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {d.votes.length} vote(s) exprimé(s)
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
                        {voteOpen === d.numero ? "Fermer" : "Délibérer"}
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
                  <Badge className={`text-[10px] border ${statutStyles[d.statut]}`}>{d.statut}</Badge>
                </div>

                <div className="my-2 flex items-center justify-between border-t border-border/50 pt-2 text-xs">
                  <ScoreBadge note={d.note} />
                  <span className="text-muted-foreground">{d.boursier ? "✓ Boursier" : "Non boursier"} · {d.distance}</span>
                </div>

                <button
                  onClick={() => setVoteOpen(voteOpen === d.numero ? null : d.numero)}
                  className="w-full rounded-xl bg-primary py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  {voteOpen === d.numero ? "Fermer le formulaire" : "Délibérer / Voter"}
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
                Membres de la Commission
              </h3>
              <span className="text-xs font-bold text-primary">
                {membres.filter((m) => m.presence === "Présent").length}/{membres.length}
              </span>
            </div>

            <p className="text-[11px] text-muted-foreground my-2">
              Cliquez sur le statut d&apos;un membre pour modifier son émargement :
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
                      <span className="text-[10px] text-muted-foreground">{m.role}</span>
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
                    {m.presence === "Présent" ? "✓ Présent" : "✗ Absent"}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Selection Criteria Weightings */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                Critères & Coefficients
              </h3>
              <button
                onClick={() => setShowConfigModal(true)}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Modifier
              </button>
            </div>

            <ul className="mt-3 flex flex-col gap-3">
              {criteres.map((c) => (
                <li key={c.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={c.actif ? "font-semibold text-foreground" : "text-muted-foreground line-through"}>
                      {c.critere}
                    </span>
                    <span className="font-bold text-primary">{c.actif ? `${c.poids}%` : "Inactif"}</span>
                  </div>
                  {c.actif && <Progress value={c.poids} className="h-1.5" />}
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
        title="Délibération du dossier"
        subtitle="Vote électronique nominatif des membres de la commission"
        maxWidth="lg"
      >
        {voteDossier && <VoteForm dossier={voteDossier} onClose={() => setVoteOpen(null)} />}
      </ModalDialog>
      <ModalDialog
        isOpen={!!presenceCible}
        onClose={() => setPresenceCible(null)}
        title="Modifier l'émargement"
        subtitle={presenceCible ? `${presenceCible.nom} · actuellement ${presenceCible.actuel}` : undefined}
        maxWidth="sm"
      >
        {presenceCible && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              Confirmez le passage de <strong className="text-foreground">{presenceCible.nom}</strong> à{" "}
              <strong className="text-foreground">{presenceCible.actuel === "Présent" ? "Absent" : "Présent"}</strong>.
              Cela recalcule le quorum de la session.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPresenceCible(null)} className="rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary">Annuler</button>
              <button
                onClick={() => {
                  void toggleMemberPresence(presenceCible.id, presenceCible.actuel === "Présent" ? "Absent" : "Présent")
                  setPresenceCible(null)
                }}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
              >
                Confirmer
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </DcouShell>
  )
}
