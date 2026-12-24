"use client"

import { useI18n } from "@/lib/i18n/client"

import { useState } from "react"
import Link from "next/link"
import { MobileTopBar } from "@/components/mobile-frame"
import { ActionNotification } from "@/components/shared/action-notification"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge } from "@/components/shared/status-badge"
import { useDossiersStore } from "@/lib/dossier-store"
import { Loader2, Scale, Send } from "lucide-react"
import { dateEtudiant, erreurEtudiant } from "../presentation"

export default function RecoursPage() {
  const { t, locale, intl } = useI18n()
  const { dossiers, isLoaded, deposerRecours } = useDossiersStore()
  const d = dossiers[0]
  const [motif, setMotif] = useState("")
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState("")

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!d) return
    setEnvoi(true)
    setErreur("")
    try {
      await deposerRecours(d.numero, motif)
    } catch (err) {
      setErreur(erreurEtudiant(err, t))
    }
    setEnvoi(false)
  }

  const refus = d?.historique.find((h) => h.action.toLowerCase().includes("refus"))

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title={t("Recours", "Appeal")} />

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        {isLoaded && (!d || d.statut !== "Refusé") && !d?.recours ? (
          <EmptyState
            icon={Scale}
            title={t("Aucun recours possible", "No appeal available")}
            description={t("Le recours n'est ouvert qu'aux dossiers refusés par la commission.", "Only applications rejected by the housing committee can be appealed.")}
            action={
              <Link href="/etudiant" className="rounded-full border border-border px-5 py-2.5 text-sm font-medium hover:bg-accent">
                {t("Retour", "Back")}
              </Link>
            }
          />
        ) : d?.recours ? (
          <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold tracking-tight">{t("Recours déposé", "Appeal submitted")}</h2>
              <StatusBadge status={d.recours.statut} showIcon />
            </div>
            <p className="text-xs text-muted-foreground">
              {t("Dossier ", "Application ")}{d.numero}{t(" · déposé le ", " · submitted on ")}{dateEtudiant(d.recours.date, locale, intl)}
            </p>
            <p className="rounded-2xl bg-secondary p-3 text-sm">{d.recours.motif}</p>
            {d.recours.reponse ? (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("Réponse de la commission", "Housing committee response")}
                </p>
                <p className="mt-1 text-sm">{d.recours.reponse}</p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t("Votre recours sera examiné lors de la session « Recours et cas spéciaux » de la commission.", "The housing committee will review your appeal at its appeals and special cases session.")}
              </p>
            )}
          </section>
        ) : d ? (
          <form onSubmit={envoyer} className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                <Scale className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="font-semibold tracking-tight">{t("Contester la décision", "Appeal the decision")}</h2>
                <p className="text-xs text-muted-foreground">{t("Dossier ", "Application ")}{d.numero}</p>
              </div>
            </div>

            {refus?.detail && (
              <p className="rounded-2xl bg-secondary p-3 text-xs text-muted-foreground">
                {t("Motif du refus : ", "Reason for rejection: ")}<span className="text-foreground">{refus.detail}</span>
              </p>
            )}

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">{t("Exposé de votre recours *", "Grounds for your appeal *")}</span>
              <textarea
                required
                minLength={30}
                rows={6}
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                placeholder={t("Expliquez les éléments nouveaux ou les erreurs que vous souhaitez voir réexaminés (30 caractères minimum).", "Explain any new information or errors you want the committee to review (at least 30 characters).")}
                className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </label>

            {erreur && <ActionNotification type="error" message={erreur} />}

            <button
              type="submit"
              disabled={envoi}
              className="flex items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" strokeWidth={1.75} />}
              {t("Déposer le recours", "Submit appeal")}
            </button>
            <p className="text-[11px] text-muted-foreground">{t("Un seul recours est possible par dossier.", "You can submit one appeal per application.")}</p>
          </form>
        ) : null}
      </main>
    </div>
  )
}
