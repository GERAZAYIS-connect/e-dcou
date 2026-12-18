"use client"

import { useState } from "react"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { useRenouvellements } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { ActionNotification } from "@/components/shared/action-notification"
import { EmptyState } from "@/components/shared/empty-state"
import { PrimaryButton } from "@/components/shared/form"
import { RefreshCw, Send, Check, X, DoorOpen } from "lucide-react"
import type { RenouvellementItem, RenouvellementStatut } from "@/lib/types"

const filtres = ["Tous", "Non répondu", "En attente", "Validé", "Refusé", "Libéré"]

export default function RenouvellementPage() {
  const { items, periode, dateLimite, decider, relancer } = useRenouvellements()
  const [filtre, setFiltre] = useState("Tous")
  const [retour, setRetour] = useState<{ type: "success" | "error"; message: string } | null>(null)

  const compte = (s: RenouvellementStatut) => items.filter((r) => r.statut === s).length
  const total = items.length
  const pctGlobal = total ? Math.round((compte("Validé") / total) * 100) : 0
  const visibles = items.filter((r) => filtre === "Tous" || r.statut === filtre)

  const parCite = [...new Set(items.map((r) => r.cite))].map((cite) => {
    const de = items.filter((r) => r.cite === cite)
    return { cite, valide: de.filter((r) => r.statut === "Validé").length, total: de.length }
  })

  const agir = async (action: () => Promise<unknown>, succes: string) => {
    try {
      await action()
      setRetour({ type: "success", message: succes })
    } catch (e) {
      setRetour({ type: "error", message: errorMessage(e) })
    }
  }

  const actions = (r: RenouvellementItem) => (
    <div className="flex items-center gap-1">
      {(r.statut === "En attente" || r.statut === "Refusé") && (
        <button
          onClick={() => agir(() => decider(r.numero, "Validé"), `Renouvellement de ${r.nom} validé.`)}
          aria-label={`Valider le renouvellement de ${r.nom}`}
          title="Valider"
          className="flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10"
        >
          <Check className="h-4 w-4" strokeWidth={2} />
        </button>
      )}
      {(r.statut === "En attente" || r.statut === "Non répondu") && (
        <button
          onClick={() => agir(() => decider(r.numero, "Refusé"), `Renouvellement de ${r.nom} refusé.`)}
          aria-label={`Refuser le renouvellement de ${r.nom}`}
          title="Refuser"
          className="flex h-8 w-8 items-center justify-center rounded-full text-destructive transition-colors hover:bg-destructive/10"
        >
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
      )}
      {(r.statut === "Refusé" || r.statut === "Non répondu") && (
        <button
          onClick={() => {
            if (window.confirm(`Libérer la chambre ${r.chambre} occupée par ${r.nom} ? L'attribution sera retirée.`))
              void agir(() => decider(r.numero, "Libéré"), `Chambre ${r.chambre} libérée.`)
          }}
          aria-label={`Libérer la chambre de ${r.nom}`}
          title="Libérer la chambre"
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent"
        >
          <DoorOpen className="h-4 w-4" strokeWidth={1.75} />
        </button>
      )}
    </div>
  )

  return (
    <DcouShell title="Renouvellements" subtitle={`Campagne de renouvellement ${periode} · Échéance ${dateLimite}`}>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {(["Validé", "En attente", "Non répondu", "Refusé"] as const).map((s) => (
          <StatKpiCard
            key={s}
            label={s === "En attente" ? "À valider" : `${s}s`}
            valeur={compte(s)}
            unite={`/ ${total}`}
            evolution={total ? `${Math.round((compte(s) / total) * 100)}%` : undefined}
            onClick={() => setFiltre(s)}
          />
        ))}
      </section>

      {retour && <ActionNotification type={retour.type} message={retour.message} onDismiss={() => setRetour(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1">
              {filtres.map((f) => (
                <button
                  key={f}
                  onClick={() => setFiltre(f)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    filtre === f ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <PrimaryButton
              disabled={compte("Non répondu") === 0}
              onClick={async () => {
                try {
                  const { relances } = await relancer()
                  setRetour({ type: "success", message: `${relances} résident(s) relancé(s).` })
                } catch (e) {
                  setRetour({ type: "error", message: errorMessage(e) })
                }
              }}
            >
              <Send className="h-4 w-4" strokeWidth={1.75} />
              Relancer les non-répondus ({compte("Non répondu")})
            </PrimaryButton>
          </div>

          {visibles.length === 0 ? (
            <EmptyState icon={RefreshCw} title="Aucun résident" description="Aucun renouvellement dans cette catégorie." />
          ) : (
            <ul className="flex flex-col gap-2">
              {visibles.map((r) => (
                <li key={r.numero} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 lg:p-4">
                  <AvatarInitials initials={r.initiales} photoId={r.photoId} name={r.nom} size="md" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium leading-tight">{r.nom}</span>
                    <span className="text-xs text-muted-foreground">
                      {r.matricule} · {r.chambre} · {r.cite}
                    </span>
                    <span className="mt-0.5 text-[11px] text-muted-foreground">
                      <span className={r.detteLoyer ? "text-destructive" : ""}>
                        {r.detteLoyer ? "Dette de loyer" : "Loyer à jour"}
                      </span>
                      {" · "}
                      <span className={r.reinscrit ? "" : "text-destructive"}>
                        {r.reinscrit ? "Réinscrit" : "Réinscription non confirmée"}
                      </span>
                      {r.dateReponse !== "—" && ` · réponse du ${r.dateReponse}`}
                      {r.relances > 0 && ` · ${r.relances} relance(s)`}
                    </span>
                  </div>
                  <StatusBadge status={r.statut} size="sm" />
                  {actions(r)}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
              Progression globale
            </h3>
            <div className="mt-4 flex flex-col gap-1">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-semibold tracking-tight">{pctGlobal}%</span>
                <span className="text-xs text-muted-foreground">validés</span>
              </div>
              <Progress value={pctGlobal} className="h-2" />
              <p className="text-xs text-muted-foreground">
                {compte("Validé")} / {total} résidents
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Avancement par cité</h3>
            <div className="mt-4 flex flex-col gap-4">
              {parCite.map((c) => {
                const pct = Math.round((c.valide / c.total) * 100)
                return (
                  <div key={c.cite} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{c.cite}</span>
                      <span className="text-muted-foreground">{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-2" />
                    <p className="text-xs text-muted-foreground">
                      {c.valide}/{c.total} validés
                    </p>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      </div>
    </DcouShell>
  )
}
