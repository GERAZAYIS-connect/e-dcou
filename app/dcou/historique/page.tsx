"use client"

import { useEffect, useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { api, errorMessage } from "@/lib/client/api"
import type { HistoriqueData } from "@/lib/types"
import { CreditCard, FolderOpen, History, Loader2, Lock, RefreshCw, Users } from "lucide-react"

const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`

export default function HistoriquePage() {
  const [data, setData] = useState<HistoriqueData | null>(null)
  const [annee, setAnnee] = useState("")
  const [erreur, setErreur] = useState("")

  useEffect(() => {
    let actif = true
    setErreur("")
    api<HistoriqueData>(`/historique${annee ? `?annee=${encodeURIComponent(annee)}` : ""}`)
      .then((d) => {
        if (!actif) return
        setData(d)
        if (!annee) setAnnee(d.annee)
      })
      .catch((e) => { if (actif) setErreur(errorMessage(e)) })
    return () => { actif = false }
  }, [annee])

  return (
    <DcouShell title="Historique des campagnes" subtitle="Consultation en lecture seule des données des années précédentes">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Campagne</span>
          <select
            value={annee}
            onChange={(e) => setAnnee(e.target.value)}
            className="rounded-full border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-primary"
          >
            {(data?.annees ?? []).map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5" />
          Lecture seule
        </span>
      </div>

      {erreur && <p className="mb-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{erreur}</p>}

      {!data ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</div>
      ) : (
        <div className="flex flex-col gap-5">
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
            <StatKpiCard label="Dossiers" valeur={data.statistiques.dossiers} unite="de l'année" />
            <StatKpiCard label="Paiements" valeur={data.statistiques.paiements} unite="confirmés" />
            <StatKpiCard label="Encaissé" valeur={fcfa(data.statistiques.montantPaye)} />
            <StatKpiCard label="Renouvellements" valeur={data.statistiques.renouvellements} />
            <StatKpiCard label="Sessions" valeur={data.statistiques.sessions} unite="commission" />
          </section>

          <section className="rounded-3xl border border-border bg-card p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><History className="h-4 w-4 text-brand" />Répartition des dossiers</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {data.statistiques.parStatut.length === 0 && <span className="text-xs text-muted-foreground">Aucun dossier pour cette campagne.</span>}
              {data.statistiques.parStatut.map((s) => (
                <span key={s.label} className="flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs">
                  <StatusBadge status={s.label} size="sm" />
                  <strong>{s.valeur}</strong>
                </span>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-border bg-card p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><FolderOpen className="h-4 w-4 text-brand" />Dossiers de la campagne {data.annee}</h2>
            {data.dossiers.length === 0 ? (
              <div className="mt-3"><EmptyState icon={RefreshCw} title="Aucune donnée" description="Aucun dossier n'est enregistré pour cette campagne." /></div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-2 py-2">Dossier</th>
                      <th className="px-2 py-2">Étudiant</th>
                      <th className="px-2 py-2">Chambre</th>
                      <th className="px-2 py-2">Statut</th>
                      <th className="px-2 py-2 text-right">Dû</th>
                      <th className="px-2 py-2 text-right">Payé</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.dossiers.map((d) => (
                      <tr key={d.numero} className="border-b border-border/60 last:border-0">
                        <td className="px-2 py-2 font-mono text-xs">{d.numero}</td>
                        <td className="px-2 py-2"><span className="font-medium">{d.etudiant}</span><span className="block text-[11px] text-muted-foreground">{d.matricule}</span></td>
                        <td className="px-2 py-2">{d.chambre ?? "—"}</td>
                        <td className="px-2 py-2"><StatusBadge status={d.statut} size="sm" /></td>
                        <td className="px-2 py-2 text-right tabular-nums">{fcfa(d.total)}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{fcfa(d.paye)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="h-3.5 w-3.5" /> Seuls les rôles habilités peuvent consulter cet historique ; aucune modification n’y est possible.
            <CreditCard className="ml-2 h-3.5 w-3.5" /> Les montants proviennent des paiements confirmés.
          </p>
        </div>
      )}
    </DcouShell>
  )
}
