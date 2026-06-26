"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { DcouShell } from "@/components/dcou-shell"
import { infraStats, tickets, infrastructures, planningMaintenance } from "@/lib/mock-data"
import { ArrowUpRight, Minus, Plus, Wrench, AlertTriangle, CheckCircle2, Clock, CircleDot, CalendarDays, X, Upload } from "lucide-react"

const ticketStatutStyles: Record<string, string> = {
  Signalé: "bg-destructive/10 text-destructive",
  Assigné: "bg-secondary text-secondary-foreground",
  "En cours": "bg-secondary text-secondary-foreground",
  Résolu: "bg-primary text-primary-foreground",
  Fermé: "bg-secondary text-muted-foreground",
}
const prioriteColor: Record<string, string> = {
  Critique: "text-destructive",
  Haute: "text-destructive/70",
  Normale: "text-muted-foreground",
}
const etatStyles: Record<string, string> = {
  Bon: "bg-primary text-primary-foreground",
  Dégradé: "bg-destructive/10 text-destructive",
  "En maintenance": "bg-secondary text-secondary-foreground",
  "Hors service": "bg-destructive/20 text-destructive",
}
const ticketStatutIcon: Record<string, React.ElementType> = {
  Signalé: AlertTriangle,
  Assigné: CircleDot,
  "En cours": Clock,
  Résolu: CheckCircle2,
  Fermé: CheckCircle2,
}

function SignalementForm({ onClose }: { onClose: () => void }) {
  const [batiment, setBatiment] = useState("Bâtiment A")
  const [infra, setInfra] = useState("")
  const [titre, setTitre] = useState("")
  const [description, setDescription] = useState("")
  const [priorite, setPriorite] = useState("Normale")
  const [submitted, setSubmitted] = useState(false)

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <CheckCircle2 className="h-6 w-6 text-primary" strokeWidth={2} />
        </div>
        <div>
          <p className="font-semibold">Signalement soumis</p>
          <p className="mt-0.5 text-sm text-muted-foreground">TKT-089 · {batiment} · Priorité {priorite}</p>
        </div>
        <button onClick={onClose} className="mt-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-accent">Fermer</button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Nouveau signalement</h3>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" strokeWidth={2} /></button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Bâtiment</label>
          <select value={batiment} onChange={(e) => setBatiment(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-1 focus:ring-primary">
            {["Bâtiment A", "Bâtiment D", "Bâtiment G"].map((b) => <option key={b}>{b}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Infrastructure concernée</label>
          <select value={infra} onChange={(e) => setInfra(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-1 focus:ring-primary">
            <option value="">Sélectionner…</option>
            {infrastructures.filter((i) => i.cite === batiment).map((i) => <option key={i.id}>{i.nom}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Titre du problème</label>
          <input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex : Fuite d'eau au Niveau 2…" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary" />
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Description détaillée</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Localisation précise, symptômes observés, depuis quand…" rows={3} className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Priorité</label>
          <div className="flex gap-2">
            {["Normale", "Haute", "Critique"].map((p) => (
              <button key={p} onClick={() => setPriorite(p)} className={`flex-1 rounded-full py-2 text-xs font-medium transition-colors ${priorite === p ? p === "Critique" ? "bg-destructive text-destructive-foreground" : p === "Haute" ? "bg-destructive/60 text-white" : "bg-secondary text-secondary-foreground" : "border border-border bg-card hover:bg-accent"}`}>{p}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Photo (optionnel)</label>
          <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background py-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent">
            <Upload className="h-4 w-4" strokeWidth={1.75} />
            Ajouter une photo
          </button>
        </div>
      </div>

      <button disabled={!titre || !description} onClick={() => setSubmitted(true)} className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
        <AlertTriangle className="h-4 w-4" strokeWidth={2} />
        Soumettre le signalement
      </button>
    </div>
  )
}

export default function InfrastructuresPage() {
  const [showForm, setShowForm] = useState(false)

  return (
    <DcouShell title="Infrastructures" subtitle="Inventaire, signalements & maintenance · Bâtiments UY1">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {infraStats.map((s) => (
          <div key={s.label} className="rounded-3xl border border-border bg-card p-4 lg:p-5">
            <p className="text-xs leading-snug text-muted-foreground">{s.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">{s.valeur}</p>
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              {s.tendance === "up" ? <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} /> : <Minus className="h-3.5 w-3.5" strokeWidth={2} />}
              <span>{s.evolution}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Tickets de signalement</h3>
            <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span className="hidden sm:inline">{showForm ? "Annuler" : "Nouveau signalement"}</span>
            </button>
          </div>

          {showForm && (
            <div className="rounded-3xl border border-border bg-card p-5">
              <SignalementForm onClose={() => setShowForm(false)} />
            </div>
          )}

          <ul className="flex flex-col gap-2">
            {tickets.map((t) => {
              const Icon = ticketStatutIcon[t.statut] ?? CircleDot
              return (
                <li key={t.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-accent sm:flex-row sm:items-start">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ticketStatutStyles[t.statut].includes("destructive") ? "bg-destructive/10" : "bg-secondary"}`}>
                    <Icon className={`h-[18px] w-[18px] ${ticketStatutStyles[t.statut].includes("destructive") ? "text-destructive" : "text-secondary-foreground"}`} strokeWidth={1.75} />
                  </div>
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{t.titre}</span>
                      <span className={`text-xs font-medium ${prioriteColor[t.priorite]}`}>{t.priorite}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{t.description}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span>{t.cite}</span><span>·</span><span>{t.dateSignalement}</span>
                      {t.assigneA !== "—" && <><span>·</span><span>→ {t.assigneA}</span></>}
                    </div>
                  </div>
                  <Badge className={`shrink-0 border-0 text-xs hover:opacity-100 ${ticketStatutStyles[t.statut]}`}>{t.statut}</Badge>
                </li>
              )
            })}
          </ul>
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground"><Wrench className="h-4 w-4" strokeWidth={1.75} />Inventaire</h3>
            <ul className="mt-4 flex flex-col gap-2">
              {infrastructures.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-accent">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium leading-snug">{i.nom}</span>
                    <span className="text-xs text-muted-foreground">{i.type} · {i.cite}</span>
                  </div>
                  <Badge className={`shrink-0 border-0 text-xs hover:opacity-100 ${etatStyles[i.etat]}`}>{i.etat}</Badge>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground"><CalendarDays className="h-4 w-4" strokeWidth={1.75} />Planning maintenance</h3>
            <ul className="mt-4 flex flex-col gap-3">
              {planningMaintenance.map((m) => (
                <li key={m.id} className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{m.titre}</span>
                    <span className={`text-xs font-medium ${m.statut === "Terminé" ? "text-muted-foreground" : "text-primary"}`}>{m.statut}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{m.date} · {m.duree} · {m.technicien}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </DcouShell>
  )
}
