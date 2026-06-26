import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { citesDetail, chambresRegistre } from "@/lib/mock-data"
import { Building2, DoorOpen, Wrench, Users } from "lucide-react"

const statutStyles: Record<string, string> = {
  Disponible: "bg-primary text-primary-foreground",
  Complète: "bg-secondary text-secondary-foreground",
  Maintenance: "bg-destructive/10 text-destructive",
}

export default function ChambresPage() {
  const totalChambres = citesDetail.reduce((s, c) => s + c.total, 0)
  const totalOccupe = citesDetail.reduce((s, c) => s + c.occupe, 0)

  return (
    <DcouShell title="Cités & chambres" subtitle="Registre numérique du parc d'hébergement">
      {/* Synthèse */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-3xl border border-border bg-card p-4 lg:p-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Building2 className="h-4 w-4" strokeWidth={1.75} />
            <p className="text-xs">Cités</p>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">{citesDetail.length}</p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 lg:p-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <DoorOpen className="h-4 w-4" strokeWidth={1.75} />
            <p className="text-xs">Lits totaux</p>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">
            {totalChambres.toLocaleString("fr-FR")}
          </p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 lg:p-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-4 w-4" strokeWidth={1.75} />
            <p className="text-xs">Occupés</p>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">
            {totalOccupe.toLocaleString("fr-FR")}
          </p>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 lg:p-5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Wrench className="h-4 w-4" strokeWidth={1.75} />
            <p className="text-xs">Disponibles</p>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">
            {(totalChambres - totalOccupe).toLocaleString("fr-FR")}
          </p>
        </div>
      </section>

      {/* Détail par cité */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {citesDetail.map((c) => {
          const pct = Math.round((c.occupe / c.total) * 100)
          return (
            <div key={c.nom} className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold tracking-tight">{c.nom}</h3>
                  <p className="text-xs text-muted-foreground">
                    {c.occupe}/{c.total} lits · {pct}%
                  </p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  <Building2 className="h-5 w-5" strokeWidth={1.75} />
                </div>
              </div>
              <Progress value={pct} className="h-2" />
              <div className="flex flex-col gap-2">
                {c.blocs.map((b) => {
                  const bp = Math.round((b.occupe / b.total) * 100)
                  return (
                    <div key={b.bloc} className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{b.bloc}</span>
                      <span className="font-medium">
                        {b.occupe}/{b.total} · {bp}%
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </section>

      {/* Registre des chambres */}
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Registre des chambres
        </h3>

        {/* Tableau — desktop */}
        <div className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3 font-medium">Chambre</th>
                <th className="px-5 py-3 font-medium">Cité</th>
                <th className="px-5 py-3 font-medium">Bloc</th>
                <th className="px-5 py-3 font-medium">Occupation</th>
                <th className="px-5 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {chambresRegistre.map((ch) => (
                <tr key={ch.numero} className="border-b border-border last:border-0 transition-colors hover:bg-accent">
                  <td className="px-5 py-3 font-medium">{ch.numero}</td>
                  <td className="px-5 py-3">{ch.cite}</td>
                  <td className="px-5 py-3 text-muted-foreground">{ch.bloc}</td>
                  <td className="px-5 py-3 text-muted-foreground">
                    {ch.occupee}/{ch.capacite} lits
                  </td>
                  <td className="px-5 py-3">
                    <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[ch.statut]}`}>
                      {ch.statut}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cartes — mobile */}
        <ul className="flex flex-col gap-2 lg:hidden">
          {chambresRegistre.map((ch) => (
            <li
              key={ch.numero}
              className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-xs font-semibold text-secondary-foreground">
                {ch.numero.split("-")[0]}
              </div>
              <div className="flex flex-1 flex-col">
                <span className="text-sm font-medium leading-tight">Chambre {ch.numero}</span>
                <span className="text-xs text-muted-foreground">
                  {ch.cite} · {ch.bloc} · {ch.occupee}/{ch.capacite}
                </span>
              </div>
              <Badge className={`shrink-0 border-0 text-xs hover:opacity-100 ${statutStyles[ch.statut]}`}>
                {ch.statut}
              </Badge>
            </li>
          ))}
        </ul>
      </section>
    </DcouShell>
  )
}
