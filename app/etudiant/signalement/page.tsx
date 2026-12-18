"use client"

import { useState } from "react"
import { MobileTopBar } from "@/components/mobile-frame"
import { FileUploader } from "@/components/shared/file-uploader"
import { StatusBadge } from "@/components/shared/status-badge"
import { ActionNotification } from "@/components/shared/action-notification"
import { useInfra } from "@/lib/client/stores"
import { useDossiersStore } from "@/lib/dossier-store"
import { ReserveResidents } from "@/components/shared/reserve-residents"
import { errorMessage, uploadFile } from "@/lib/client/api"
import { Loader2, Send, Wrench } from "lucide-react"

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary"

export default function SignalementPage() {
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
      setRetour({ type: "success", message: "Signalement transmis au service technique." })
    } catch (err) {
      setRetour({ type: "error", message: errorMessage(err) })
    }
    setEnvoi(false)
  }

  if (isLoaded && !chambre) return <ReserveResidents titre="Signaler une panne" quoi="Le signalement de panne" />

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="Signaler une panne" />

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        <form onSubmit={envoyer} className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Wrench className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="font-semibold tracking-tight">Nouveau signalement</h2>
              <p className="text-xs text-muted-foreground">
                {chambre
                  ? `Chambre ${chambre.numero} · Bâtiment ${chambre.batiment} · ${chambre.cite}`
                  : "Précisez le lieu dans la description."}
              </p>
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Objet *</span>
            <input
              required
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Ex : Fuite d'eau dans les sanitaires du niveau 2"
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
              placeholder="Localisation précise, symptômes observés, depuis quand…"
              className={`${inputClass} resize-none`}
            />
          </label>

          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Urgence</span>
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
                  {p}
                </button>
              ))}
            </div>
          </div>

          <FileUploader
            id="photo-panne"
            label="Photo (facultatif)"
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
            Envoyer le signalement
          </button>
        </form>

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Mes signalements ({tickets.length})
          </h2>
          {tickets.length === 0 ? (
            <p className="text-sm text-muted-foreground">Vous n&apos;avez encore rien signalé.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {tickets.map((t) => (
                <li key={t.id} className="flex flex-col gap-1.5 rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-medium leading-snug">{t.titre}</span>
                    <StatusBadge status={t.statut} size="sm" />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {t.id} · {t.dateSignalement} · priorité {t.priorite.toLowerCase()}
                    {t.assigneA !== "—" ? ` · pris en charge par ${t.assigneA}` : ""}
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
