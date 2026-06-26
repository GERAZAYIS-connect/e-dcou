import { MobileTopBar } from "@/components/mobile-frame"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { activites, associations } from "@/lib/mock-data"
import { CalendarDays, Clock, MapPin, Users, Check } from "lucide-react"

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

// Activités visibles par l'étudiant de la Cité Bois d'Ébène
const activitesVisibles = activites.filter(
  (a) => a.cite === "Cité Bois d'Ébène" || a.cite === "Toutes les cités"
)

const associationsCite = associations.filter(
  (a) => a.cite === "Cité Bois d'Ébène" || a.cite === "Toutes les cités"
)

export default function EtudiantActivitesPage() {
  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="Activités & Vie de la cité" />

      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-5">
        {/* Intro */}
        <section className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Cité Bois d'Ébène
          </p>
          <h2 className="text-xl font-semibold tracking-tight">Événements & Annonces</h2>
        </section>

        {/* Liste des activités */}
        <ul className="flex flex-col gap-3">
          {activitesVisibles.map((a) => {
            const pct = a.capacite > 0 ? Math.round((a.inscrits / a.capacite) * 100) : 0
            const inscrit = a.id === "ACT-002" // simulation : inscrit à ACT-002

            return (
              <li
                key={a.id}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${categorieColor[a.categorie]}`}
                  >
                    {a.categorie}
                  </span>
                  <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[a.statut]}`}>
                    {a.statut}
                  </Badge>
                  {inscrit && (
                    <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                      Inscrit
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold leading-snug">{a.titre}</p>
                  <p className="text-xs text-muted-foreground">{a.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {a.date}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {a.heure}
                  </span>
                  {a.capacite > 0 && (
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {a.inscrits}/{a.capacite} inscrits
                    </span>
                  )}
                </div>

                {a.capacite > 0 && <Progress value={pct} className="h-1.5" />}

                {a.statut === "Ouvert" && !inscrit && (
                  <button className="mt-1 flex w-full items-center justify-center rounded-full bg-primary py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
                    S'inscrire
                  </button>
                )}
                {a.statut === "Ouvert" && inscrit && (
                  <button className="mt-1 flex w-full items-center justify-center rounded-full border border-border bg-card py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent">
                    Se désinscrire
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        {/* Associations */}
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Associations de ta cité
          </h2>
          <ul className="flex flex-col gap-2">
            {associationsCite.map((a) => (
              <li
                key={a.nom}
                className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-sm font-semibold text-secondary-foreground">
                  {a.nom.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold">{a.nom}</span>
                  <span className="text-xs text-muted-foreground">{a.description}</span>
                  <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {a.membres} membres · Président : {a.president}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}
