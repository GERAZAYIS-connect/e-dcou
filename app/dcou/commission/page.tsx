"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import {
  commissionStats,
  commissionDossiers,
  commissionMembres,
  criteresSelection,
} from "@/lib/mock-data"
import { Users, CheckCircle2, XCircle, Clock, ChevronRight, Download, Star, X } from "lucide-react"

const statutStyles: Record<string, string> = {
  "À examiner": "bg-secondary text-secondary-foreground",
  "En délibération": "bg-secondary text-secondary-foreground",
  Retenu: "bg-primary text-primary-foreground",
  Refusé: "bg-destructive/10 text-destructive",
}

function ScoreBadge({ note }: { note: number }) {
  const color = note >= 75 ? "text-primary" : note >= 50 ? "text-foreground" : "text-destructive"
  return (
    <span className={`flex items-center gap-1 font-semibold tabular-nums ${color}`}>
      <Star className="h-3.5 w-3.5" strokeWidth={2} />
      {note}/100
    </span>
  )
}

function VoteForm({ dossier, onClose }: { dossier: (typeof commissionDossiers)[0]; onClose: () => void }) {
  const [note, setNote] = useState(3)
  const [decision, setDecision] = useState<"Retenu" | "Refusé" | "">("")
  const [commentaire, setCommentaire] = useState("")
  const [submitted, setSubmitted] = useState(false)

  if (submitted) {
    return (
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-primary/10 px-4 py-3 text-primary">
        <CheckCircle2 className="h-5 w-5 shrink-0" strokeWidth={2} />
        <span className="text-sm font-medium">Vote enregistré pour {dossier.nom} — {decision}</span>
      </div>
    )
  }

  return (
    <div className="mt-3 rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold">Soumettre un vote — {dossier.nom}</p>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>

      {/* Note */}
      <div className="mb-3">
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">Note globale</p>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => setNote(n)}
              className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-semibold transition-colors ${
                note >= n ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Décision */}
      <div className="mb-3">
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">Décision</p>
        <div className="flex gap-2">
          {(["Retenu", "Refusé"] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDecision(d)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                decision === d
                  ? d === "Retenu"
                    ? "bg-primary text-primary-foreground"
                    : "bg-destructive text-destructive-foreground"
                  : "border border-border bg-card hover:bg-accent"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Commentaire */}
      <div className="mb-4">
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">Commentaire (optionnel)</p>
        <textarea
          value={commentaire}
          onChange={(e) => setCommentaire(e.target.value)}
          placeholder="Justification de votre décision…"
          rows={3}
          className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />
      </div>

      <button
        disabled={!decision}
        onClick={() => setSubmitted(true)}
        className="w-full rounded-full bg-primary py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Valider ma décision
      </button>
    </div>
  )
}

export default function CommissionPage() {
  const [voteOpen, setVoteOpen] = useState<string | null>(null)

  return (
    <DcouShell
      title="Commission d'attribution"
      subtitle={`${commissionStats.sessionEnCours} · ${commissionStats.dateOuverture} → ${commissionStats.dateCloture}`}
    >
      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[
          { icon: Clock, label: "À examiner", valeur: commissionStats.aExaminer.toLocaleString("fr-FR"), sub: "dossiers en attente" },
          { icon: Clock, label: "En délibération", valeur: commissionStats.enDeliberation.toLocaleString("fr-FR"), sub: "en cours de vote" },
          { icon: CheckCircle2, label: "Retenus", valeur: commissionStats.retenus.toLocaleString("fr-FR"), sub: "dossiers approuvés" },
          { icon: XCircle, label: "Refusés", valeur: commissionStats.refuses.toLocaleString("fr-FR"), sub: "dossiers refusés" },
        ].map((k) => (
          <div key={k.label} className="rounded-3xl border border-border bg-card p-4 lg:p-5">
            <div className="flex items-center gap-2 text-muted-foreground">
              <k.icon className="h-4 w-4" strokeWidth={1.75} />
              <p className="text-xs">{k.label}</p>
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">{k.valeur}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{k.sub}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Dossiers */}
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Dossiers en délibération</h3>
            <button className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-accent">
              <Download className="h-4 w-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Exporter</span>
            </button>
          </div>

          {/* Desktop */}
          <div className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Étudiant</th>
                  <th className="px-5 py-3 font-medium">Critères</th>
                  <th className="px-5 py-3 font-medium">Score</th>
                  <th className="px-5 py-3 font-medium">Statut</th>
                  <th className="px-5 py-3 font-medium">Vote</th>
                </tr>
              </thead>
              <tbody>
                {commissionDossiers.map((d) => (
                  <>
                    <tr key={d.numero} className="border-b border-border last:border-0 transition-colors hover:bg-accent">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">{d.initiales}</div>
                          <div className="flex flex-col">
                            <span className="font-medium">{d.nom}</span>
                            <span className="text-xs text-muted-foreground">{d.matricule} · {d.faculte}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted-foreground">
                        <div className="flex flex-col gap-0.5">
                          <span>{d.boursier ? "✓ Boursier" : "✗ Non boursier"}</span>
                          <span>{d.distance}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3"><ScoreBadge note={d.note} /></td>
                      <td className="px-5 py-3">
                        <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[d.statut]}`}>{d.statut}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <button
                          onClick={() => setVoteOpen(voteOpen === d.numero ? null : d.numero)}
                          className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium transition-colors hover:bg-accent"
                        >
                          {voteOpen === d.numero ? "Annuler" : "Voter"}
                        </button>
                      </td>
                    </tr>
                    {voteOpen === d.numero && (
                      <tr key={`vote-${d.numero}`}>
                        <td colSpan={5} className="px-5 pb-3">
                          <VoteForm dossier={d} onClose={() => setVoteOpen(null)} />
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile */}
          <ul className="flex flex-col gap-2 lg:hidden">
            {commissionDossiers.map((d) => (
              <li key={d.numero} className="flex flex-col rounded-2xl border border-border bg-card">
                <div className="flex items-center gap-3 p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">{d.initiales}</div>
                  <div className="flex flex-1 flex-col">
                    <span className="text-sm font-medium leading-tight">{d.nom}</span>
                    <span className="text-xs text-muted-foreground">{d.distance} · {d.boursier ? "Boursier" : "Non boursier"}</span>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <ScoreBadge note={d.note} />
                    <Badge className={`shrink-0 border-0 text-xs hover:opacity-100 ${statutStyles[d.statut]}`}>{d.statut}</Badge>
                  </div>
                </div>
                <div className="border-t border-border px-3 pb-3">
                  <button
                    onClick={() => setVoteOpen(voteOpen === d.numero ? null : d.numero)}
                    className="mt-2 w-full rounded-full border border-border bg-card py-2 text-xs font-medium transition-colors hover:bg-accent"
                  >
                    {voteOpen === d.numero ? "Annuler" : "Soumettre un vote"}
                  </button>
                  {voteOpen === d.numero && <VoteForm dossier={d} onClose={() => setVoteOpen(null)} />}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Colonne latérale */}
        <div className="flex flex-col gap-4">
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <Users className="h-4 w-4" strokeWidth={1.75} />Membres
            </h3>
            <ul className="mt-4 flex flex-col gap-2">
              {commissionMembres.map((m) => (
                <li key={m.nom} className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">{m.initiales}</div>
                  <div className="flex flex-1 flex-col">
                    <span className="text-sm font-medium leading-tight">{m.nom}</span>
                    <span className="text-xs text-muted-foreground">{m.role}</span>
                  </div>
                  <span className={`text-xs font-medium ${m.vote === "Présent" ? "text-primary" : "text-muted-foreground"}`}>{m.vote}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Critères configurés</h3>
            <ul className="mt-4 flex flex-col gap-3">
              {criteresSelection.map((c) => (
                <li key={c.critere} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={c.actif ? "font-medium" : "text-muted-foreground line-through"}>{c.critere}</span>
                    <span className="text-muted-foreground">{c.actif ? `${c.poids}%` : "Inactif"}</span>
                  </div>
                  {c.actif && <Progress value={c.poids} className="h-1.5" />}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </DcouShell>
  )
}
