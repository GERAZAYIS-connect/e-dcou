import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { kpis, dossiersRecents, occupationCites } from "@/lib/mock-data"
import { ArrowUpRight, Search, SlidersHorizontal, ChevronRight, Minus } from "lucide-react"

const statutStyles: Record<string, string> = {
  Attribué: "bg-primary text-primary-foreground",
  Retenu: "bg-secondary text-secondary-foreground",
  "En examen": "bg-secondary text-secondary-foreground",
  Soumis: "bg-secondary text-secondary-foreground",
  Refusé: "bg-destructive/10 text-destructive",
}

export default function DcouPage() {
  return (
    <DcouShell title="Tableau de bord DCOU" subtitle="Rentrée 2025 · Suivi des cités universitaires">
      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-3xl border border-border bg-card p-4 lg:p-5">
            <p className="text-xs leading-snug text-muted-foreground">{kpi.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">{kpi.valeur}</p>
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              {kpi.tendance === "up" ? (
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
              ) : (
                <Minus className="h-3.5 w-3.5" strokeWidth={2} />
              )}
              <span>{kpi.evolution}</span>
            </div>
          </div>
        ))}
      </section>

      {/* Grille 2 colonnes sur desktop */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Dossiers récents */}
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Dossiers récents
            </h3>
            <button
              aria-label="Filtrer"
              className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-accent"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Recherche — mobile */}
          <div className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 lg:hidden">
            <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <input
              type="text"
              placeholder="Nom, matricule ou n° de dossier"
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          <ul className="flex flex-col gap-2">
            {dossiersRecents.map((d) => (
              <li key={d.numero}>
                <button className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:bg-accent lg:p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                    {d.initiales}
                  </div>
                  <div className="flex flex-1 flex-col">
                    <span className="text-sm font-medium leading-tight">{d.nom}</span>
                    <span className="text-xs text-muted-foreground">
                      {d.numero} · {d.cite}
                    </span>
                  </div>
                  <Badge className={`shrink-0 border-0 text-xs hover:opacity-100 ${statutStyles[d.statut]}`}>
                    {d.statut}
                  </Badge>
                  <ChevronRight className="hidden h-4 w-4 text-muted-foreground lg:block" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>

          <Link
            href="/dcou/dossiers"
            className="flex w-full items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm font-medium transition-colors hover:bg-accent"
          >
            Voir tous les dossiers
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </section>

        {/* Occupation par cité */}
        <section className="rounded-3xl border border-border bg-card p-5 lg:h-fit">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Taux d&apos;occupation
          </h3>
          <div className="mt-4 flex flex-col gap-4">
            {occupationCites.map((c) => {
              const pct = Math.round((c.occupe / c.total) * 100)
              return (
                <div key={c.cite} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{c.cite}</span>
                    <span className="text-muted-foreground">
                      {c.occupe}/{c.total} · {pct}%
                    </span>
                  </div>
                  <Progress value={pct} className="h-2" />
                </div>
              )
            })}
          </div>
        </section>
      </div>
    </DcouShell>
  )
}
