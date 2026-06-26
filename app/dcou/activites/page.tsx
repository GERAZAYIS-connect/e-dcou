"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { activites, associations, activiteStats } from "@/lib/mock-data"
import { ArrowUpRight, Minus, Plus, CalendarDays, Users, MapPin, Clock, CheckCircle2, X } from "lucide-react"

const categorieColor: Record<string, string> = {
  Sportif: "bg-primary text-primary-foreground",
  Culturel: "bg-secondary text-secondary-foreground",
  Académique: "bg-secondary text-secondary-foreground",
  Associatif: "bg-secondary text-secondary-foreground",
  Annonce: "bg-destructive/10 text-destructive",
}
const statutStyles: Record<string, string> = {
  Ouvert: "bg-primary text-primary-foreground",
  Complet: "bg-secondary text-muted-foreground",
  Passé: "bg-secondary text-muted-foreground",
  Annonce: "bg-destructive/10 text-destructive",
}

function NouvelEvenementForm({ onClose }: { onClose: () => void }) {
  const [titre, setTitre] = useState("")
  const [categorie, setCategorie] = useState("Sportif")
  const [batiment, setBatiment] = useState("Bâtiment A")
  const [date, setDate] = useState("")
  const [heure, setHeure] = useState("")
  const [capacite, setCapacite] = useState("")
  const [description, setDescription] = useState("")
  const [submitted, setSubmitted] = useState(false)

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <CheckCircle2 className="h-6 w-6 text-primary" strokeWidth={2} />
        </div>
        <div>
          <p className="font-semibold">Événement créé</p>
          <p className="mt-0.5 text-sm text-muted-foreground">« {titre} » · {batiment}</p>
        </div>
        <button onClick={onClose} className="mt-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-accent">Fermer</button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Créer un événement</h3>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" strokeWidth={2} /></button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Titre de l'événement</label>
          <input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex : Tournoi de basketball…" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Catégorie</label>
          <select value={categorie} onChange={(e) => setCategorie(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-1 focus:ring-primary">
            {["Sportif", "Culturel", "Académique", "Associatif", "Annonce"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Bâtiment</label>
          <select value={batiment} onChange={(e) => setBatiment(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-1 focus:ring-primary">
            {["Tous bâtiments", "Bâtiment A", "Bâtiment D", "Bâtiment G"].map((b) => <option key={b}>{b}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-1 focus:ring-primary" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Heure</label>
          <input type="time" value={heure} onChange={(e) => setHeure(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-1 focus:ring-primary" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Capacité (places)</label>
          <input type="number" value={capacite} onChange={(e) => setCapacite(e.target.value)} placeholder="Ex : 150" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary" />
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Détails de l'événement…" rows={3} className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary" />
        </div>
      </div>

      <button disabled={!titre || !date} onClick={() => setSubmitted(true)} className="w-full rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
        Créer l'événement
      </button>
    </div>
  )
}

export default function ActivitesPage() {
  const [showForm, setShowForm] = useState(false)

  return (
    <DcouShell title="Activités des bâtiments" subtitle="Calendrier, associations et annonces · Rentrée 2025">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {activiteStats.map((s) => (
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
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Événements & Annonces</h3>
            <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span className="hidden sm:inline">{showForm ? "Annuler" : "Créer un événement"}</span>
            </button>
          </div>

          {showForm && (
            <div className="rounded-3xl border border-border bg-card p-5">
              <NouvelEvenementForm onClose={() => setShowForm(false)} />
            </div>
          )}

          <ul className="flex flex-col gap-3">
            {activites.map((a) => {
              const pct = a.capacite > 0 ? Math.round((a.inscrits / a.capacite) * 100) : 0
              return (
                <li key={a.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-accent">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${categorieColor[a.categorie]}`}>{a.categorie}</span>
                        <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[a.statut]}`}>{a.statut}</Badge>
                      </div>
                      <p className="text-sm font-semibold leading-snug">{a.titre}</p>
                      <p className="text-xs text-muted-foreground">{a.description}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />{a.date}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" strokeWidth={1.75} />{a.heure}</span>
                    <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />{a.cite}</span>
                    {a.capacite > 0 && <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" strokeWidth={1.75} />{a.inscrits}/{a.capacite}</span>}
                  </div>
                  {a.capacite > 0 && <Progress value={pct} className="h-1.5" />}
                </li>
              )
            })}
          </ul>
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 lg:h-fit">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Associations</h3>
          <ul className="mt-4 flex flex-col gap-3">
            {associations.map((a) => (
              <li key={a.nom} className="flex flex-col gap-1 rounded-2xl border border-border p-3 transition-colors hover:bg-accent">
                <div className="flex items-start justify-between">
                  <span className="text-sm font-semibold leading-snug">{a.nom}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${a.actif ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>{a.actif ? "Actif" : "Inactif"}</span>
                </div>
                <p className="text-xs text-muted-foreground">{a.description}</p>
                <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" strokeWidth={1.75} />{a.membres} membres</span>
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />{a.cite}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </DcouShell>
  )
}
