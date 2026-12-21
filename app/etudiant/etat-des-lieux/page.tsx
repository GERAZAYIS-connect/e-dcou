"use client"

import { useState } from "react"
import { MobileTopBar } from "@/components/mobile-frame"
import { EmptyState } from "@/components/shared/empty-state"
import { useEtatsDesLieuxStore } from "@/lib/etat-des-lieux-store"
import { errorMessage } from "@/lib/client/api"
import type { EtatDesLieuxItem, EtatElementNiveau } from "@/lib/types"
import { AlertTriangle, CheckCircle2, ClipboardCheck, Loader2, PenLine } from "lucide-react"

const niveauStyle: Record<EtatElementNiveau, string> = {
  Bon: "bg-secondary text-secondary-foreground",
  Usé: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  Endommagé: "bg-destructive/10 text-destructive",
  Manquant: "bg-destructive/10 text-destructive",
}

const dateLisible = (s?: string) => (s ? new Date(s.replace(" ", "T") + "Z").toLocaleString("fr-FR") : "—")

export default function EtatDesLieuxPage() {
  const { items, isLoaded, signer } = useEtatsDesLieuxStore()
  const [enCours, setEnCours] = useState<string | null>(null)
  const [contestation, setContestation] = useState<{ id: string; motif: string } | null>(null)
  const [erreur, setErreur] = useState("")

  const agir = async (item: EtatDesLieuxItem, action: "signer" | "contester", motif?: string) => {
    setEnCours(item.id)
    setErreur("")
    try {
      await signer(item.id, action, motif)
      setContestation(null)
    } catch (e) {
      setErreur(errorMessage(e))
    }
    setEnCours(null)
  }

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="État des lieux" />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        {erreur && <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{erreur}</p>}

        {isLoaded && items.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="Aucun état des lieux"
            description="L'état des lieux d'entrée est ouvert dès qu'une chambre vous est attribuée. Le concierge le complète lors de la remise des clés."
          />
        ) : (
          items.map((item) => {
            const entree = items.find((x) => x.dossier === item.dossier && x.type === "Entrée")
            const ecarts = item.type === "Sortie" && entree
              ? item.elements.filter((e) => entree.elements.find((a) => a.cle === e.cle)?.etat !== e.etat).length
              : null
            const aSigner = !item.signeEtudiantLe && item.statut !== "Contesté"
            return (
              <section key={item.id} className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold tracking-tight">État des lieux d&apos;{item.type.toLowerCase()}</h2>
                    <p className="text-xs text-muted-foreground">
                      Chambre {item.chambre} · Bâtiment {item.batiment} · dossier {item.dossier}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    item.statut === "Signé" ? "bg-brand/15 text-brand" : item.statut === "Contesté" ? "bg-destructive/10 text-destructive" : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  }`}>
                    {item.statut}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                  <span>Agent : {item.effectuePar ?? "—"}</span>
                  <span>Créé le : {dateLisible(item.createdAt)}</span>
                  <span>Signature agent : {dateLisible(item.signeAgentLe)}</span>
                  <span>Votre signature : {dateLisible(item.signeEtudiantLe)}</span>
                  {item.compteurEau && <span>Compteur eau : {item.compteurEau}</span>}
                  {item.compteurElectricite && <span>Compteur électricité : {item.compteurElectricite}</span>}
                </div>

                <div className="flex flex-col gap-1.5">
                  {item.elements.map((e) => (
                    <div key={e.cle} className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-muted-foreground">{e.label}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${niveauStyle[e.etat]}`}>{e.etat}</span>
                    </div>
                  ))}
                </div>

                {item.observations && (
                  <p className="rounded-2xl bg-secondary/60 p-3 text-xs leading-relaxed">{item.observations}</p>
                )}
                {ecarts !== null && (
                  <p className={`flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-medium ${ecarts ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-brand/10 text-brand"}`}>
                    {ecarts ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    {ecarts ? `${ecarts} différence(s) avec l'état des lieux d'entrée` : "Conforme à l'état des lieux d'entrée"}
                  </p>
                )}
                {item.type === "Sortie" && item.cautionRetention > 0 && (
                  <p className="text-xs text-muted-foreground">Retenue sur caution proposée : {item.cautionRetention.toLocaleString("fr-FR")} FCFA</p>
                )}

                {aSigner && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => agir(item, "signer")}
                      disabled={enCours === item.id}
                      className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      {enCours === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PenLine className="h-3.5 w-3.5" />}
                      Signer
                    </button>
                    <button
                      onClick={() => setContestation(contestation?.id === item.id ? null : { id: item.id, motif: "" })}
                      className="rounded-full border border-border px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-accent"
                    >
                      Contester
                    </button>
                  </div>
                )}

                {contestation?.id === item.id && (
                  <form
                    onSubmit={(e) => { e.preventDefault(); void agir(item, "contester", contestation.motif) }}
                    className="flex flex-col gap-2 rounded-2xl border border-border p-3"
                  >
                    <textarea
                      required
                      value={contestation.motif}
                      onChange={(e) => setContestation({ id: item.id, motif: e.target.value })}
                      placeholder="Expliquez ce que vous contestez (élément, état, compteur…)"
                      className="min-h-20 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    />
                    <button type="submit" disabled={enCours === item.id} className="self-start rounded-full bg-destructive px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
                      Envoyer la contestation
                    </button>
                  </form>
                )}
              </section>
            )
          })
        )}
      </main>
    </div>
  )
}
