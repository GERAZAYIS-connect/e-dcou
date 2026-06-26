import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { paiementsStats, transactions, moyensPaiement } from "@/lib/mock-data"
import { ArrowUpRight, Minus, Search, Download } from "lucide-react"

const statutStyles: Record<string, string> = {
  Confirmé: "bg-primary text-primary-foreground",
  "En cours": "bg-secondary text-secondary-foreground",
  Échoué: "bg-destructive/10 text-destructive",
}

export default function PaiementsPage() {
  return (
    <DcouShell title="Paiements" subtitle="Suivi des encaissements · Mobile Money & guichet">
      {/* Statistiques */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {paiementsStats.map((s) => (
          <div key={s.label} className="rounded-3xl border border-border bg-card p-4 lg:p-5">
            <p className="text-xs leading-snug text-muted-foreground">{s.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">
              {s.valeur}
              <span className="ml-1 text-xs font-normal text-muted-foreground">{s.unite}</span>
            </p>
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              {s.tendance === "up" ? (
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
              ) : (
                <Minus className="h-3.5 w-3.5" strokeWidth={2} />
              )}
              <span>{s.evolution}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Transactions */}
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Transactions récentes
            </h3>
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 sm:w-56">
                <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                <input
                  type="text"
                  placeholder="Référence, nom"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
              </div>
              <button
                aria-label="Exporter"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card transition-colors hover:bg-accent"
              >
                <Download className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Tableau — desktop */}
          <div className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Étudiant</th>
                  <th className="px-5 py-3 font-medium">Moyen</th>
                  <th className="px-5 py-3 font-medium">Montant</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.ref} className="border-b border-border last:border-0 transition-colors hover:bg-accent">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
                          {t.initiales}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-medium">{t.nom}</span>
                          <span className="text-xs text-muted-foreground">{t.ref}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">{t.moyen}</td>
                    <td className="px-5 py-3 font-medium">{t.montant.toLocaleString("fr-FR")} FCFA</td>
                    <td className="px-5 py-3 text-muted-foreground">{t.date}</td>
                    <td className="px-5 py-3">
                      <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[t.statut]}`}>
                        {t.statut}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cartes — mobile */}
          <ul className="flex flex-col gap-2 lg:hidden">
            {transactions.map((t) => (
              <li key={t.ref} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                  {t.initiales}
                </div>
                <div className="flex flex-1 flex-col">
                  <span className="text-sm font-medium leading-tight">{t.nom}</span>
                  <span className="text-xs text-muted-foreground">{t.moyen}</span>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-sm font-medium">{t.montant.toLocaleString("fr-FR")}</span>
                  <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[t.statut]}`}>
                    {t.statut}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Répartition par moyen */}
        <section className="rounded-3xl border border-border bg-card p-5 lg:h-fit">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Moyens de paiement
          </h3>
          <div className="mt-4 flex flex-col gap-4">
            {moyensPaiement.map((m) => (
              <div key={m.moyen} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{m.moyen}</span>
                  <span className="text-muted-foreground">{m.part}%</span>
                </div>
                <Progress value={m.part} className="h-2" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </DcouShell>
  )
}
