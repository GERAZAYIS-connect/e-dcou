"use client"

import { useI18n } from "@/lib/i18n/client"

import { useState } from "react"
import { MobileTopBar } from "@/components/mobile-frame"
import { FileUploader } from "@/components/shared/file-uploader"
import { StatusBadge } from "@/components/shared/status-badge"
import { ActionNotification } from "@/components/shared/action-notification"
import { useInfra } from "@/lib/client/stores"
import { useDossiersStore } from "@/lib/dossier-store"
import { ReserveResidents } from "@/components/shared/reserve-residents"
import { uploadFile } from "@/lib/client/api"
import { Loader2, Send, Wrench } from "lucide-react"
import { dateEtudiant, erreurEtudiant, libelleEtudiant } from "../presentation"

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary"

export default function SignalementPage() {
  const { t, s, locale, intl } = useI18n()
  const { tickets, signaler } = useInfra()
  const { dossiers, isLoaded } = useDossiersStore()
  const chambre = dossiers.find((d) => d.chambre)?.chambre

  const [titre, setTitre] = useState("")
  const [description, setDescription] = useState("")
  const [priorite, setPriorite] = useState("Normale")
  const [photo, setPhoto] = useState<File | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [retour, setRetour] = useState<{ type: "success" | "error"; message: string } | null>(null)

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault()
    setEnvoi(true)
    setRetour(null)
    try {
      const photoId = photo ? (await uploadFile(photo)).id : undefined
      await signaler({ titre, description, priorite, photoId })
      setTitre("")
      setDescription("")
      setPhoto(null)
      setRetour({ type: "success", message: t("Signalement transmis au service technique.", "Report sent to the maintenance team.") })
    } catch (err) {
      setRetour({ type: "error", message: erreurEtudiant(err, t) })
    }
    setEnvoi(false)
  }

  if (isLoaded && !chambre) return <ReserveResidents titre={t("Signaler une panne", "Report a maintenance issue")} quoi={t("Le signalement de panne", "Maintenance reporting")} />

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title={t("Signaler une panne", "Report a maintenance issue")} />

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        <form onSubmit={envoyer} className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Wrench className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="font-semibold tracking-tight">{t("Nouveau signalement", "New maintenance report")}</h2>
              <p className="text-xs text-muted-foreground">
                {chambre
                  ? t(`Chambre ${chambre.numero} · Bâtiment ${chambre.batiment} · ${chambre.cite}`, `Room ${chambre.numero} · Building ${chambre.batiment} · ${chambre.cite}`)
                  : t("Précisez le lieu dans la description.", "Include the location in your description.")}
              </p>
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">{t("Objet *", "Subject *")}</span>
            <input
              required
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder={t("Ex : Fuite d'eau dans les sanitaires du niveau 2", "E.g. Water leak in the second-floor bathroom")}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Description *</span>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("Localisation précise, symptômes observés, depuis quand…", "Exact location, what you noticed and when it started…")}
              className={`${inputClass} resize-none`}
            />
          </label>

          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">{t("Urgence", "Priority")}</span>
            <div className="flex gap-2">
              {["Normale", "Haute", "Critique"].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriorite(p)}
                  aria-pressed={priorite === p}
                  className={`flex-1 rounded-full py-2 text-xs font-medium transition-colors ${
                    priorite === p
                      ? p === "Critique"
                        ? "bg-destructive text-white"
                        : "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {libelleEtudiant(p, t, s)}
                </button>
              ))}
            </div>
          </div>

          <FileUploader
            id="photo-panne"
            label={t("Photo (facultatif)", "Photo (optional)")}
            accept="JPG, PNG"
            fileName={photo?.name}
            onUpload={setPhoto}
            onRemove={() => setPhoto(null)}
          />

          {retour && <ActionNotification type={retour.type} message={retour.message} onDismiss={() => setRetour(null)} />}

          <button
            type="submit"
            disabled={envoi}
            className="flex items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" strokeWidth={1.75} />}
            {t("Envoyer le signalement", "Submit report")}
          </button>
        </form>

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Mes signalements (", "My reports (")}{tickets.length})
          </h2>
          {tickets.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("Vous n'avez encore rien signalé.", "You haven't reported any issues yet.")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {tickets.map((ticket) => (
                <li key={ticket.id} className="flex flex-col gap-1.5 rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-medium leading-snug">{ticket.titre}</span>
                    <StatusBadge status={ticket.statut} size="sm" />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {ticket.id} · {dateEtudiant(ticket.dateSignalement, locale, intl)}{t(" · priorité ", " · priority ")}{libelleEtudiant(ticket.priorite, t, s).toLowerCase()}
                    {ticket.assigneA !== "—" ? t(` · pris en charge par ${ticket.assigneA}`, ` · handled by ${ticket.assigneA}`) : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
