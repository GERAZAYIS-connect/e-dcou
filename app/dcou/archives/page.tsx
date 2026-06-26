"use client"

import { useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { archives, archiveCategories, archiveStats } from "@/lib/mock-data"
import { ArrowUpRight, Minus, Search, Upload, Download, FileText, FileSpreadsheet, CheckCircle2, X } from "lucide-react"

const categorieColor: Record<string, string> = {
  Attribution: "bg-primary text-primary-foreground",
  "Procès-verbal": "bg-secondary text-secondary-foreground",
  Paiement: "bg-secondary text-secondary-foreground",
  Correspondance: "bg-secondary text-secondary-foreground",
  RH: "bg-secondary text-secondary-foreground",
  Infrastructure: "bg-secondary text-secondary-foreground",
}

function TeleversementForm({ onClose }: { onClose: () => void }) {
  const [nomDoc, setNomDoc] = useState("")
  const [categorie, setCategorie] = useState("Procès-verbal")
  const [annee, setAnnee] = useState("2025")
  const [fichier, setFichier] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <CheckCircle2 className="h-6 w-6 text-primary" strokeWidth={2} />
        </div>
        <div>
          <p className="font-semibold">Document téléversé</p>
          <p className="mt-0.5 text-sm text-muted-foreground">« {nomDoc} » · {categorie} · {annee}</p>
        </div>
        <button onClick={onClose} className="mt-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-accent">Fermer</button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Téléverser un document</h3>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" strokeWidth={2} /></button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Nom du document</label>
          <input value={nomDoc} onChange={(e) => setNomDoc(e.target.value)} placeholder="Ex : PV Commission Attribution oct. 2025" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Catégorie</label>
          <select value={categorie} onChange={(e) => setCategorie(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-1 focus:ring-primary">
            {["Attribution", "Procès-verbal", "Paiement", "Correspondance", "RH", "Infrastructure"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Année de référence</label>
          <select value={annee} onChange={(e) => setAnnee(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-1 focus:ring-primary">
            {["2025", "2024", "2023", "2022", "2021"].map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Fichier</label>
          <button
            onClick={() => setFichier(!fichier)}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed py-8 text-sm transition-colors ${fichier ? "border-primary bg-primary/5 text-primary" : "border-border bg-background text-muted-foreground hover:bg-accent"}`}
          >
            {fichier ? (
              <><CheckCircle2 className="h-8 w-8" strokeWidth={1.75} /><span className="font-medium">document.pdf sélectionné</span></>
            ) : (
              <><Upload className="h-8 w-8" strokeWidth={1.75} /><span>Glisser-déposer ou cliquer pour sélectionner</span><span className="text-xs">PDF, DOCX, XLSX — max 20 Mo</span></>
            )}
          </button>
        </div>
      </div>

      <button disabled={!nomDoc || !fichier} onClick={() => setSubmitted(true)} className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
        <Upload className="h-4 w-4" strokeWidth={1.75} />
        Téléverser le document
      </button>
    </div>
  )
}

export default function ArchivesPage() {
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState("")
  const [filtreCat, setFiltreCat] = useState("Tous")

  const filtered = archives.filter((a) => {
    const matchSearch = !search || a.nom.toLowerCase().includes(search.toLowerCase()) || a.auteur.toLowerCase().includes(search.toLowerCase())
    const matchCat = filtreCat === "Tous" || a.categorie === filtreCat
    return matchSearch && matchCat
  })

  return (
    <DcouShell title="Archives administratives" subtitle="Documents numérisés · Recherche & téléchargement">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {archiveStats.map((s) => (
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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 sm:max-w-md">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} type="text" placeholder="Rechercher un document, un auteur…" className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        </div>
        <button onClick={() => setShowForm(!showForm)} className="flex w-fit items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
          <Upload className="h-4 w-4" strokeWidth={1.75} />
          {showForm ? "Annuler" : "Téléverser un document"}
        </button>
      </div>

      {showForm && (
        <div className="rounded-3xl border border-border bg-card p-5">
          <TeleversementForm onClose={() => setShowForm(false)} />
        </div>
      )}

      <div className="flex items-center gap-2 overflow-x-auto">
        {[{ label: "Tous", count: archives.length }, ...archiveCategories].map((c, i) => (
          <button key={c.label} onClick={() => setFiltreCat(c.label)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${filtreCat === c.label ? "bg-primary text-primary-foreground" : "border border-border bg-card hover:bg-accent"}`}>
            {c.label}
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${filtreCat === c.label ? "bg-primary-foreground/20 text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>{c.count}</span>
          </button>
        ))}
      </div>

      <section className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="px-5 py-3 font-medium">Document</th>
              <th className="px-5 py-3 font-medium">Catégorie</th>
              <th className="px-5 py-3 font-medium">Auteur</th>
              <th className="px-5 py-3 font-medium">Date</th>
              <th className="px-5 py-3 font-medium">Taille</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a.id} className="cursor-pointer border-b border-border last:border-0 transition-colors hover:bg-accent">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                      {a.format === "PDF" ? <FileText className="h-[18px] w-[18px]" strokeWidth={1.75} /> : <FileSpreadsheet className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-medium">{a.nom}</span>
                      <span className="text-xs text-muted-foreground">{a.id}</span>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${categorieColor[a.categorie]}`}>{a.categorie}</span>
                </td>
                <td className="px-5 py-3 text-muted-foreground">{a.auteur}</td>
                <td className="px-5 py-3 text-muted-foreground">{a.date}</td>
                <td className="px-5 py-3 text-muted-foreground">{a.taille}</td>
                <td className="px-5 py-3 text-right">
                  <button aria-label={`Télécharger ${a.nom}`} className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-accent">
                    <Download className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">Aucun document trouvé</p>}
      </section>

      <ul className="flex flex-col gap-2 lg:hidden">
        {filtered.map((a) => (
          <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              {a.format === "PDF" ? <FileText className="h-5 w-5" strokeWidth={1.75} /> : <FileSpreadsheet className="h-5 w-5" strokeWidth={1.75} />}
            </div>
            <div className="flex flex-1 flex-col">
              <span className="text-sm font-medium leading-tight">{a.nom}</span>
              <span className="text-xs text-muted-foreground">{a.categorie} · {a.date} · {a.taille}</span>
            </div>
            <button aria-label={`Télécharger ${a.nom}`}><Download className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} /></button>
          </li>
        ))}
      </ul>
    </DcouShell>
  )
}
