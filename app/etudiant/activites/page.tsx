"use client"

import { useI18n } from "@/lib/i18n/client"

import { useState } from "react"
import { MobileTopBar } from "@/components/mobile-frame"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { EmptyState } from "@/components/shared/empty-state"
import { useActivites } from "@/lib/client/stores"
import { useDossiersStore } from "@/lib/dossier-store"
import { ReserveResidents } from "@/components/shared/reserve-residents"
import { CalendarDays, Clock, MapPin, Users, Check, Loader2 } from "lucide-react"
import { dateEtudiant, erreurEtudiant, libelleEtudiant } from "../presentation"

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

export default function EtudiantActivitesPage() {
  const { t, s, locale, intl } = useI18n()
  const { activites, associations, loaded, inscrire, desinscrire } = useActivites()
  const [enCours, setEnCours] = useState<string | null>(null)
  const [erreur, setErreur] = useState("")
  const { dossiers, isLoaded } = useDossiersStore()

  const basculer = async (id: string, inscrit: boolean) => {
    setEnCours(id)
    setErreur("")
    try {
      await (inscrit ? desinscrire(id) : inscrire(id))
    } catch (e) {
      setErreur(erreurEtudiant(e, t))
    }
    setEnCours(null)
  }

  if (isLoaded && !dossiers.some((d) => d.chambre)) return <ReserveResidents titre={t("Activités", "Activities")} quoi={t("La vie de la cité", "Residence life")} />

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title={t("Activités & Vie de la cité", "Activities & residence life")} />

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        <section className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{t("Cités universitaires UY1", "UY1 university residences")}</p>
          <h2 className="text-xl font-semibold tracking-tight">{t("Événements & Annonces", "Events & announcements")}</h2>
        </section>

        {erreur && <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{erreur}</p>}

        {loaded && activites.length === 0 && (
          <EmptyState icon={CalendarDays} title={t("Aucune activité", "No activities")} description={t("Aucun événement n'est programmé pour le moment.", "There are no events scheduled right now.")} />
        )}

        <ul className="grid gap-3 md:grid-cols-2">
          {activites.map((a) => {
            const pct = a.capacite > 0 ? Math.round((a.inscrits / a.capacite) * 100) : 0
            return (
              <li key={a.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${categorieColor[a.categorie] ?? "bg-secondary"}`}
                  >
                    {libelleEtudiant(a.categorie, t, s)}
                  </span>
                  <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[a.statut] ?? "bg-secondary"}`}>
                    {libelleEtudiant(a.statut, t, s)}
                  </Badge>
                  {a.inscrit && (
                    <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                      {t("Inscrit", "Registered")}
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
                    {dateEtudiant(a.date, locale, intl)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {a.heure}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {a.cite}
                  </span>
                  {a.capacite > 0 && (
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {a.inscrits}/{a.capacite}{t(" inscrits", " registered")}
                    </span>
                  )}
                </div>

                {a.capacite > 0 && <Progress value={pct} className="h-1.5" />}

                {a.capacite > 0 && (a.statut === "Ouvert" || a.inscrit) && a.statut !== "Passé" && (
                  <button
                    onClick={() => basculer(a.id, a.inscrit)}
                    disabled={enCours === a.id}
                    className={`mt-1 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-medium transition-colors disabled:opacity-60 ${
                      a.inscrit
                        ? "border border-border bg-card text-muted-foreground hover:bg-accent"
                        : "bg-primary text-primary-foreground hover:opacity-90"
                    }`}
                  >
                    {enCours === a.id && <Loader2 className="h-4 w-4 animate-spin" />}
                    {a.inscrit ? t("Se désinscrire", "Cancel registration") : t("S'inscrire", "Register")}
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        {associations.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Associations", "Student associations")}</h2>
            <ul className="grid gap-2 md:grid-cols-2">
              {associations.map((a) => (
                <li key={a.nom} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-sm font-semibold text-secondary-foreground">
                    {a.nom.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold">{a.nom}</span>
                    <span className="text-xs text-muted-foreground">{a.description}</span>
                    <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {a.membres}{t(" membres · Président : ", " members · President: ")}{a.president}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
