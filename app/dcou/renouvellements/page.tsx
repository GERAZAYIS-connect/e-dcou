"use client"

import { useState } from "react"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { useRenouvellements } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatRouteDate, type BilingualText } from "../dossiers/route-i18n"
import { useI18n } from "@/lib/i18n/client"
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
  const { t, s, intl } = useI18n()
  const { items, periode, dateLimite, decider, relancer } = useRenouvellements()
  const [filtre, setFiltre] = useState("Tous")
  const [action, setAction] = useState<ActionRenouvellement | null>(null)
  const [retour, setRetour] = useState<{ type: "success" | "error"; message: BilingualText } | null>(null)

  const compte = (statut: RenouvellementStatut) => items.filter((r) => r.statut === statut).length
  const total = items.length
  const sansReponse = compte("Non répondu")
  const pctGlobal = total ? Math.round((compte("Validé") / total) * 100) : 0
  const visibles = items.filter((r) => filtre === "Tous" || r.statut === filtre)

  const parCite = [...new Set(items.map((r) => r.cite))].map((cite) => {
    const de = items.filter((r) => r.cite === cite)
    return { cite, valide: de.filter((r) => r.statut === "Validé").length, total: de.length }
  })

  const agir = async (action: () => Promise<unknown>, succes: BilingualText) => {
    try {
      await action()
      setRetour({ type: "success", message: succes })
    } catch (e) {
      setRetour({ type: "error", message: [errorMessage(e, "fr"), errorMessage(e, "en")] })
    }
  }

  const executer = async () => {
    if (!action) return
    const a = action
    setAction(null)
    if (a.type === "relancer") {
      try {
        const { relances } = await relancer()
        setRetour({ type: "success", message: [`${relances} résident(s) relancé(s).`, `Reminders sent to ${relances} ${relances === 1 ? "resident" : "residents"}.`] })
      } catch (e) {
        setRetour({ type: "error", message: [errorMessage(e, "fr"), errorMessage(e, "en")] })
      }
      return
    }
    const r = a.r!
    if (a.type === "valider") await agir(() => decider(r.numero, "Validé"), [`Renouvellement de ${r.nom} validé.`, `Renewal approved for ${r.nom}.`])
    if (a.type === "refuser") await agir(() => decider(r.numero, "Refusé"), [`Renouvellement de ${r.nom} refusé.`, `Renewal rejected for ${r.nom}.`])
    if (a.type === "liberer") await agir(() => decider(r.numero, "Libéré"), [`Chambre ${r.chambre} libérée.`, `Room ${r.chambre} released.`])
  }

  const actions = (r: RenouvellementItem) => (
    <div className="flex items-center gap-1">
      {(r.statut === "En attente" || r.statut === "Refusé") && (
        <button
          onClick={() => setAction({ type: "valider", r })}
          aria-label={t(`Valider le renouvellement de ${r.nom}`, `Approve the renewal for ${r.nom}`)}
          title={t("Valider", "Approve")}
          className="flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10"
        >
          <Check className="h-4 w-4" strokeWidth={2} />
        </button>
      )}
      {(r.statut === "En attente" || r.statut === "Non répondu") && (
        <button
          onClick={() => setAction({ type: "refuser", r })}
          aria-label={t(`Refuser le renouvellement de ${r.nom}`, `Reject the renewal for ${r.nom}`)}
          title={t("Refuser", "Reject")}
          className="flex h-8 w-8 items-center justify-center rounded-full text-destructive transition-colors hover:bg-destructive/10"
        >
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
      )}
      {(r.statut === "Refusé" || r.statut === "Non répondu") && (
        <button
          onClick={() => setAction({ type: "liberer", r })}
          aria-label={t(`Libérer la chambre de ${r.nom}`, `Release the room for ${r.nom}`)}
          title={t("Libérer la chambre", "Release room")}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent"
        >
          <DoorOpen className="h-4 w-4" strokeWidth={1.75} />
        </button>
      )}
    </div>
  )

  return (
    <DcouShell title={t("Renouvellements", "Renewals")} subtitle={t(`Campagne de renouvellement ${periode} · Échéance ${dateLimite}`, `Renewal campaign ${periode} · Deadline ${formatRouteDate(dateLimite, intl)}`)}>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {(["Validé", "En attente", "Non répondu", "Refusé"] as const).map((statut) => (
          <StatKpiCard
            key={statut}
            label={statut === "En attente" ? t("À valider", "Awaiting approval") : t(`${statut}s`, statut === "Validé" ? "Approved" : s(statut))}
            valeur={compte(statut)}
            unite={`/ ${total}`}
            evolution={total ? `${Math.round((compte(statut) / total) * 100)}%` : undefined}
            onClick={() => setFiltre(statut)}
          />
        ))}
      </section>

      {retour && <ActionNotification type={retour.type} message={t(...retour.message)} onDismiss={() => setRetour(null)} />}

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
                  {f === "Tous" ? t("Tous", "All") : s(f)}
                </button>
              ))}
            </div>
            <PrimaryButton
              disabled={sansReponse === 0}
              onClick={() => setAction({ type: "relancer" })}
            >
              <Send className="h-4 w-4" strokeWidth={1.75} />
              {t(`Relancer les non-répondus (${sansReponse})`, `Remind residents who haven't responded (${sansReponse})`)}
            </PrimaryButton>
          </div>

          {visibles.length === 0 ? (
            <EmptyState icon={RefreshCw} title={t("Aucun résident", "No residents")} description={t("Aucun renouvellement dans cette catégorie.", "No renewals in this category.")} />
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
                        {r.detteLoyer ? t("Dette de loyer", "Rent outstanding") : t("Loyer à jour", "Rent up to date")}
                      </span>
                      {" · "}
                      <span className={r.reinscrit ? "" : "text-destructive"}>
                        {r.reinscrit ? t("Réinscrit", "Re-enrolled") : t("Réinscription non confirmée", "Re-enrolment not confirmed")}
                      </span>
                      {r.dateReponse !== "—" && t(` · réponse du ${r.dateReponse}`, ` · responded on ${formatRouteDate(r.dateReponse, intl)}`)}
                      {r.relances > 0 && t(` · ${r.relances} relance(s)`, ` · ${r.relances} ${r.relances === 1 ? "reminder" : "reminders"}`)}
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
              {t("Progression globale", "Overall progress")}
            </h3>
            <div className="mt-4 flex flex-col gap-1">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-semibold tracking-tight">{pctGlobal}%</span>
                <span className="text-xs text-muted-foreground">{t("validés", "approved")}</span>
              </div>
              <Progress value={pctGlobal} aria-label={t("Progression globale", "Overall progress")} className="h-2" />
              <p className="text-xs text-muted-foreground">
                {compte("Validé")} / {total} {t("résidents", "residents")}
              </p>
            </div>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Avancement par cité", "Progress by university residence")}</h3>
            <div className="mt-4 flex flex-col gap-4">
              {parCite.map((c) => {
                const pct = Math.round((c.valide / c.total) * 100)
                return (
                  <div key={c.cite} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{c.cite}</span>
                      <span className="text-muted-foreground">{pct}%</span>
                    </div>
                    <Progress value={pct} aria-label={t(`Avancement : ${c.cite}`, `Progress: ${c.cite}`)} className="h-2" />
                    <p className="text-xs text-muted-foreground">
                      {c.valide}/{c.total} {t("validés", "approved")}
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
          action?.type === "valider" ? t("Valider le renouvellement", "Approve renewal")
            : action?.type === "refuser" ? t("Refuser le renouvellement", "Reject renewal")
              : action?.type === "liberer" ? t("Libérer la chambre", "Release room")
                : t("Relancer les non-répondus", "Remind residents who haven't responded")
        }
        subtitle={action?.r ? `${action.r.nom} · ${action.r.chambre} · ${action.r.cite}` : undefined}
        maxWidth="md"
      >
        {action && (
          <div className="flex flex-col gap-4">
            {action.r ? (
              <div className="flex flex-col gap-2 rounded-2xl bg-secondary/50 p-3 text-sm">
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{t("Matricule", "Student ID")}</span><span className="font-medium">{action.r.matricule}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{t("Statut actuel", "Current status")}</span><StatusBadge status={action.r.statut} size="sm" /></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{t("Loyer", "Rent")}</span><span className={action.r.detteLoyer ? "font-medium text-destructive" : "font-medium"}>{action.r.detteLoyer ? t("Dette", "Outstanding") : t("À jour", "Up to date")}</span></div>
                <div className="flex items-center justify-between"><span className="text-muted-foreground">{t("Réinscription", "Re-enrolment")}</span><span className={action.r.reinscrit ? "font-medium" : "font-medium text-destructive"}>{action.r.reinscrit ? t("Confirmée", "Confirmed") : t("Non confirmée", "Not confirmed")}</span></div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("Une notification sera envoyée aux", "A notification will be sent to")} <strong className="text-foreground">{sansReponse}</strong> {t("résident(s) qui n'ont pas répondu.", sansReponse === 1 ? "resident who hasn't responded." : "residents who haven't responded.")}
              </p>
            )}
            {action.type === "liberer" && (
              <p className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                {t("L'attribution de la chambre sera retirée. Cette action est réservée aux dossiers refusés ou sans réponse.", "The room assignment will be withdrawn. This action is only available for rejected renewals or applications with no response.")}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setAction(null)} className="rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary">{t("Annuler", "Cancel")}</button>
              <button
                onClick={executer}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${action.type === "refuser" || action.type === "liberer" ? "bg-destructive" : "bg-primary"}`}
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
