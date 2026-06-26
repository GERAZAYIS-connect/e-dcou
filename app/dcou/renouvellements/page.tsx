import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import {
  renouvellements,
  renouvellementStats,
  renouvellementParCite,
} from "@/lib/mock-data"
import { ArrowUpRight, Minus, RefreshCw, AlertTriangle, CheckCircle2, Clock, Send } from "lucide-react"

const statutStyles: Record<string, string> = {
  Validé: "bg-primary text-primary-foreground",
  "En attente": "bg-secondary text-secondary-foreground",
  "Non répondu": "bg-destructive/10 text-destructive",
  Refusé: "bg-destructive/10 text-destructive",
  Libéré: "bg-secondary text-secondary-foreground",
}

const statutIcon: Record<string, React.ElementType> = {
  Validé: CheckCircle2,
  "En attente": Clock,
  "Non répondu": AlertTriangle,
  Refusé: AlertTriangle,
}

export default function RenouvellementPage() {
  const totalResidents = 1248
  const totalValides = renouvellementStats[0].valeur
  const pctGlobal = Math.round((totalValides / totalResidents) * 100)

  return (
    <DcouShell title="Renouvellements" subtitle="Campagne de renouvellement 2025–2026 · Échéance 30 oct. 2025">
      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {renouvellementStats.map((s) => (
          <div key={s.label} className="rounded-3xl border border-border bg-card p-4 lg:p-5">
            <p className="text-xs leading-snug text-muted-foreground">{s.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">
              {s.valeur.toLocaleString("fr-FR")}
              <span className="ml-1 text-sm font-normal text-muted-foreground">/ {s.total.toLocaleString("fr-FR")}</span>
            </p>
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              {s.tendance === "up" ? (
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
              ) : (
                <Minus className="h-3.5 w-3.5" strokeWidth={2} />
              )}
              <span>{s.pourcentage}%</span>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Liste des renouvellements */}
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Résidents — Statut de renouvellement
            </h3>
            <button className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
              <Send className="h-4 w-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Relancer les non-répondus</span>
            </button>
          </div>

          {/* Tableau — desktop */}
          <div className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Résident</th>
                  <th className="px-5 py-3 font-medium">Chambre</th>
                  <th className="px-5 py-3 font-medium">Situation</th>
                  <th className="px-5 py-3 font-medium">Statut</th>
                  <th className="px-5 py-3 font-medium">Réponse</th>
                </tr>
              </thead>
              <tbody>
                {renouvellements.map((r) => (
                  <tr
                    key={r.numero}
                    className="border-b border-border last:border-0 transition-colors hover:bg-accent"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
                          {r.initiales}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-medium">{r.nom}</span>
                          <span className="text-xs text-muted-foreground">{r.matricule}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {r.chambre} · {r.cite}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-col gap-0.5 text-xs">
                        <span className={r.detteLoyer ? "text-destructive" : "text-muted-foreground"}>
                          {r.detteLoyer ? "⚠ Dette loyer" : "✓ À jour"}
                        </span>
                        <span className={r.reinscrit ? "text-muted-foreground" : "text-destructive"}>
                          {r.reinscrit ? "✓ Réinscrit UY1" : "⚠ Non réinscrit"}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[r.statut]}`}>
                        {r.statut}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-xs text-muted-foreground">{r.dateReponse}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cartes — mobile */}
          <ul className="flex flex-col gap-2 lg:hidden">
            {renouvellements.map((r) => {
              const Icon = statutIcon[r.statut] ?? RefreshCw
              return (
                <li
                  key={r.numero}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                    {r.initiales}
                  </div>
                  <div className="flex flex-1 flex-col">
                    <span className="text-sm font-medium leading-tight">{r.nom}</span>
                    <span className="text-xs text-muted-foreground">
                      {r.chambre} · {r.cite}
                    </span>
                  </div>
                  <Badge className={`shrink-0 border-0 text-xs hover:opacity-100 ${statutStyles[r.statut]}`}>
                    {r.statut}
                  </Badge>
                </li>
              )
            })}
          </ul>
        </section>

        {/* Colonne latérale */}
        <div className="flex flex-col gap-4">
          {/* Progression globale */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
              Progression globale
            </h3>
            <div className="mt-4 flex flex-col gap-1">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-semibold tracking-tight">{pctGlobal}%</span>
                <span className="text-xs text-muted-foreground">validés</span>
              </div>
              <Progress value={pctGlobal} className="h-2" />
              <p className="text-xs text-muted-foreground">
                {totalValides.toLocaleString("fr-FR")} / {totalResidents.toLocaleString("fr-FR")} résidents
              </p>
            </div>
          </section>

          {/* Par cité */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Avancement par cité
            </h3>
            <div className="mt-4 flex flex-col gap-4">
              {renouvellementParCite.map((c) => {
                const pct = Math.round((c.valide / c.total) * 100)
                return (
                  <div key={c.cite} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{c.cite}</span>
                      <span className="text-muted-foreground">{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-2" />
                    <p className="text-xs text-muted-foreground">
                      {c.valide}/{c.total} · Limite : {c.dateLimit}
                    </p>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      </div>
    </DcouShell>
  )
}
