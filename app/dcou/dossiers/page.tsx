import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { DcouShell } from "@/components/dcou-shell"
import { dossiersComplets, dossierFiltres } from "@/lib/mock-data"
import { Search, SlidersHorizontal, ChevronRight, Plus, Download } from "lucide-react"

const statutStyles: Record<string, string> = {
  Attribué: "bg-primary text-primary-foreground",
  Retenu: "bg-secondary text-secondary-foreground",
  "En examen": "bg-secondary text-secondary-foreground",
  Soumis: "bg-secondary text-secondary-foreground",
  Refusé: "bg-destructive/10 text-destructive",
}

export default function DossiersPage() {
  return (
    <DcouShell title="Dossiers" subtitle="Gestion des demandes de logement · Rentrée 2025">
      {/* Filtres rapides */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {dossierFiltres.map((f, i) => (
          <button
            key={f.label}
            className={`rounded-3xl border p-4 text-left transition-colors lg:p-5 ${
              i === 0
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-accent"
            }`}
          >
            <p className={`text-xs ${i === 0 ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
              {f.label}
            </p>
            <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">
              {f.valeur.toLocaleString("fr-FR")}
            </p>
          </button>
        ))}
      </section>

      {/* Barre d'actions */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 lg:max-w-md">
          <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
          <input
            type="text"
            placeholder="Rechercher un dossier, un nom, un matricule"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:bg-accent">
            <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
            Filtrer
          </button>
          <button className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:bg-accent">
            <Download className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">Exporter</span>
          </button>
          <button className="flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span className="hidden sm:inline">Nouveau</span>
          </button>
        </div>
      </div>

      {/* Tableau — desktop */}
      <section className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="px-5 py-3 font-medium">Étudiant</th>
              <th className="px-5 py-3 font-medium">N° dossier</th>
              <th className="px-5 py-3 font-medium">Cité demandée</th>
              <th className="px-5 py-3 font-medium">Dépôt</th>
              <th className="px-5 py-3 font-medium">Statut</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody>
            {dossiersComplets.map((d) => (
              <tr
                key={d.numero}
                className="cursor-pointer border-b border-border last:border-0 transition-colors hover:bg-accent"
              >
                <td className="px-5 py-3">
                  <Link href={`/dcou/dossiers/${d.numero}`} className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
                      {d.initiales}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-medium">{d.nom}</span>
                      <span className="text-xs text-muted-foreground">{d.matricule}</span>
                    </div>
                  </Link>
                </td>
                <td className="px-5 py-3 text-muted-foreground">
                  <Link href={`/dcou/dossiers/${d.numero}`}>{d.numero}</Link>
                </td>
                <td className="px-5 py-3">{d.cite}</td>
                <td className="px-5 py-3 text-muted-foreground">{d.date}</td>
                <td className="px-5 py-3">
                  <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[d.statut]}`}>
                    {d.statut}
                  </Badge>
                </td>
                <td className="px-5 py-3 text-right">
                  <Link href={`/dcou/dossiers/${d.numero}`} aria-label={`Ouvrir le dossier ${d.numero}`}>
                    <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Liste — mobile */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {dossiersComplets.map((d) => (
          <li key={d.numero}>
            <Link
              href={`/dcou/dossiers/${d.numero}`}
              className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:bg-accent"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                {d.initiales}
              </div>
              <div className="flex flex-1 flex-col">
                <span className="text-sm font-medium leading-tight">{d.nom}</span>
                <span className="text-xs text-muted-foreground">
                  {d.matricule} · {d.cite}
                </span>
              </div>
              <Badge className={`shrink-0 border-0 text-xs hover:opacity-100 ${statutStyles[d.statut]}`}>
                {d.statut}
              </Badge>
            </Link>
          </li>
        ))}
      </ul>
    </DcouShell>
  )
}
