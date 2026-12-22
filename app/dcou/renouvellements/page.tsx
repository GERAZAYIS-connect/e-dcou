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
import { ModalDialog } from "@/components/shared/modal-dialog"
import { RefreshCw, Send, Check, X, DoorOpen } from "lucide-react"
import type { RenouvellementItem, RenouvellementStatut } from "@/lib/types"

const filtres = ["Tous", "Non répondu", "En attente", "Validé", "Refusé", "Libéré"]

type ActionRenouvellement = { type: "valider" | "refuser" | "liberer" | "relancer"; r?: RenouvellementItem }

export default function RenouvellementPage() {
  const { items, periode, dateLimite, decider, relancer } = useRenouvellements()
  const [filtre, setFiltre] = useState("Tous")
  const [action, setAction] = useState<ActionRenouvellement | null>(null)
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

  const executer = async () => {
    if (!action) return
    const a = action
    setAction(null)
    if (a.type === "relancer") {
      try {
        const { relances } = await relancer()
        setRetour({ type: "success", message: `${relances} résident(s) relancé(s).` })
      } catch (e) {
        setRetour({ type: "error", message: errorMessage(e) })
      }
      return
    }
    const r = a.r!
    if (a.type === "valider") await agir(() => decider(r.numero, "Validé"), `Renouvellement de ${r.nom} validé.`)
    if (a.type === "refuser") await agir(() => decider(r.numero, "Refusé"), `Renouvellement de ${r.nom} refusé.`)
    if (a.type === "liberer") await agir(() => decider(r.numero, "Libéré"), `Chambre ${r.chambre} libérée.`)
  }

  const actions = (r: RenouvellementItem) => (
    <div className="flex items-center gap-1">
      {(r.statut === "En attente" || r.statut === "Refusé") && (
        <button
          onClick={() => setAction({ type: "valider", r })}
          aria-label={`Valider le renouvellement de ${r.nom}`}
          title="Valider"
          className="flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10"
        >
          <Check className="h-4 w-4" strokeWidth={2} />
        </button>
      )}
      {(r.statut === "En attente" || r.statut === "Non répondu") && (
        <button
          onClick={() => setAction({ type: "refuser", r })}
          aria-label={`Refuser le renouvellement de ${r.nom}`}
          title="Refuser"
          className="flex h-8 w-8 items-center justify-center rounded-full text-destructive transition-colors hover:bg-destructive/10"
        >
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
      )}
      {(r.statut === "Refusé" || r.statut === "Non répondu") && (
        <button
          onClick={() => setAction({ type: "liberer", r })}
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
              onClick={() => setAction({ type: "relancer" })}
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

      <ModalDialog
        isOpen={!!action}
        onClose={() => setAction(null)}
        title={
          action?.type === "valider" ? "Valider le renouvellement"
            : action?.type === "refuser" ? "Refuser le renouvellement"
              : action?.type === "liberer" ? "Libérer la chambre"
                : "Relancer les non-répondus"
        }
        subtitle={action?.r ? `${action.r.nom} · ${action.r.chambre} · ${action.r.cite}` : undefined}
        maxWidth="md"
      >
        {action && (
          <div className="flex flex-col gap-4">
            {action.r ? (
              <div className="flex flex-col gap-2 rounded-2xl bg-secondary/50 p-3 text-sm">
                <div className="flex items-center justify-between"><span className="text-muted-foreground">Matricule</span><span className="font-medium">{action.r.matricule}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">Statut actuel</span><StatusBadge status={action.r.statut} size="sm" /></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">Loyer</span><span className={action.r.detteLoyer ? "font-medium text-destructive" : "font-medium"}>{action.r.detteLoyer ? "Dette" : "À jour"}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">Réinscription</span><span className={action.r.reinscrit ? "font-medium" : "font-medium text-destructive"}>{action.r.reinscrit ? "Confirmée" : "Non confirmée"}</span></div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Une notification sera envoyée aux <strong className="text-foreground">{compte("Non répondu")}</strong> résident(s) qui n&apos;ont pas répondu.
              </p>
            )}
            {action.type === "liberer" && (
              <p className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                L&apos;attribution de la chambre sera retirée. Cette action est réservée aux dossiers refusés ou sans réponse.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setAction(null)} className="rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary">Annuler</button>
              <button
                onClick={executer}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${action.type === "refuser" || action.type === "liberer" ? "bg-destructive" : "bg-primary"}`}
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
