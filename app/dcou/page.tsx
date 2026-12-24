"use client"

import { useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { useCampagne, useChambres, useDashboard, useSession } from "@/lib/client/stores"
import { useI18n } from "@/lib/i18n/client"
import { ChevronRight, FolderOpen, Clock, CreditCard, Building2, Sparkles, Wrench, Scale, Hourglass, RefreshCw } from "lucide-react"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { EmptyState } from "@/components/shared/empty-state"
import type { BuildingData } from "@/components/three/campus-canvas"
import { INSTRUCTION } from "@/lib/types"

const CampusCanvas3D = dynamic(
  () => import("@/components/three/campus-canvas").then((m) => m.CampusCanvas3D),
  { ssr: false, loading: () => <div className="h-72 w-full animate-pulse rounded-2xl bg-secondary sm:h-84" /> },
)

const kpiIcons = [FolderOpen, Clock, CreditCard, Building2]
const alerteIcons = { tickets: Wrench, recours: Scale, paiements: Hourglass, renouvellements: RefreshCw }

// Stable labels from /dashboard; names, record details and unfamiliar values pass through.
const labelsEn: Record<string, string> = {
  "Tableau de bord DCOU": "DCOU dashboard",
  "Suivi en temps réel des cités universitaires UY1": "Live overview of UY1 student residences",
  "Recettes et encaissements": "Revenue and collections",
  "Loyers des cités universitaires UY1": "Rent for UY1 student housing",
  "Commission d'attribution": "Housing committee",
  "Dossiers transmis pour délibération": "Applications referred to the committee",
  "Résidents": "Residents",
  "Places libres": "Available beds",
  "Chambres en maintenance": "Rooms under maintenance",
  "Loyers non soldés": "Outstanding rent",
  "Loyers encaissés": "Rent collected",
  "Reste à recouvrer": "Outstanding balance",
  "Versements à valider": "Payments awaiting verification",
  "Paiements échoués": "Failed payments",
  "Retenus": "Approved",
  "Refusés": "Rejected",
  "Dossiers de la campagne": "Applications this cycle",
  "Déposés en ligne": "Submitted online",
  "Renouvellements à traiter": "Renewals to process",
  "Lits occupés": "Occupied beds",
  "Signalements à traiter": "Issues to address",
  "Recours en attente": "Pending appeals",
  "Tickets de maintenance ouverts": "Open maintenance tickets",
  "Paiements à valider": "Payments awaiting verification",
  "Derniers signalements du bâtiment": "Latest issues reported in the building",
  "Voir tous les signalements": "View all reported issues",
  "Dernières transactions": "Latest transactions",
  "Ouvrir le journal des encaissements": "Open the collections log",
  "Dossiers à délibérer": "Applications for deliberation",
  "Ouvrir la séance de commission": "Open the committee session",
  "Dossiers récents": "Recent applications",
  "Voir tous les dossiers": "View all applications",
  "Taux d'occupation": "Occupancy rate",
  "Occupation par niveau": "Occupancy by floor",
  "Recouvrement par cité": "Collections by residence",
  "lits": "beds",
  "résident(s) avec un solde restant": "residents with an outstanding balance",
  "déclarés au guichet": "reported at the payment desk",
  "refusés par l'opérateur": "declined by the provider",
  "en attente d'un premier vote": "awaiting a first vote",
  "votes en cours": "voting in progress",
  "décision favorable": "application approved",
  "décision défavorable": "application rejected",
  "demandes en attente de décision": "applications awaiting a decision",
}

function dashboardLabelEn(label: string) {
  if (Object.hasOwn(labelsEn, label)) return labelsEn[label]
  return label
    .replace(/^Bâtiment ([A-Z0-9]{1,2}) — /, "Building $1 — ")
    .replace(/^Niveau (\d+)$/, "Floor $1")
    .replace(/^Chambres (communes|individuelles) · (\d+) niveaux$/, (_, type, n) =>
      `${type === "communes" ? "Shared" : "Single"} rooms · ${n} ${n === "1" ? "floor" : "floors"}`)
    .replace(/^(\/ \d+) lits (\(\d+%\))$/, "$1 beds $2")
    .replace(/^(\d+) chambres disponibles$/, (_, n) => `${n} ${n === "1" ? "room" : "rooms"} available`)
    .replace(/^sur (\d+) chambres$/, (_, n) => `out of ${n} ${n === "1" ? "room" : "rooms"}`)
    .replace(/^(\d+%) du dû(?=$| · )/, "$1 of rent due")
    .replace(/^(\d+) résident\(s\) concerné\(s\)$/, (_, n) => `${n} affected ${n === "1" ? "resident" : "residents"}`)
    .replace(/^(\d+) à instruire$/, "$1 awaiting review")
    .replace(/^(\d+) comptes étudiants$/, (_, n) => `${n} student ${n === "1" ? "account" : "accounts"}`)
}

export default function DcouPage() {
  const { t, s, intl } = useI18n()
  const data = useDashboard()
  const { user } = useSession()
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingData | null>(null)
  // La maquette du campus entier sert à ceux qui gèrent tout le parc.
  const parcEntier = !!user && INSTRUCTION.includes(user.role)
  const { batiments } = useChambres(parcEntier)
  const maquette = useCampagne()?.maquette3d
  const label = (value: string) => t(value, s(dashboardLabelEn(value)))

  return (
    <DcouShell title={data ? label(data.titre) : t("Tableau de bord", "Dashboard")} subtitle={data ? label(data.sousTitre) : undefined}>
      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {(data?.kpis ?? Array.from({ length: 4 }, () => ({ label: "…", valeur: "—", evolution: "", tendance: "neutral" as const }))).map(
          (kpi, index) => (
            <StatKpiCard
              key={index}
              label={label(kpi.label)}
              valeur={kpi.valeur}
              evolution={label(kpi.evolution)}
              tendance={kpi.tendance}
              icon={kpiIcons[index % kpiIcons.length]}
            />
          ),
        )}
      </section>

      {/* À traiter */}
      {data && data.alertes.length > 0 && (
        <section className="flex flex-wrap gap-2">
          {data.alertes.map((a) => {
            const Icon = alerteIcons[a.cle]
            return (
              <Link
                key={a.label}
                href={a.href}
                className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-accent"
              >
                <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                {label(a.label)}
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{a.valeur}</span>
              </Link>
            )
          })}
        </section>
      )}

      {/* Modèle 3D du campus */}
      {parcEntier && maquette && (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-foreground" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {t("Vue d'ensemble 3D du Parc Immobilier", "3D overview of student housing")}
              </h2>
            </div>
            <Link
              href="/dcou/chambres"
              className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              {t("Registre des chambres →", "Room register →")}
            </Link>
          </div>

          <CampusCanvas3D registre={batiments} selectedCode={selectedBuilding?.code} onSelectBuilding={(b) => setSelectedBuilding(b)} />
        </section>
      )}

      {data && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Éléments récents à traiter par ce rôle */}
          <section className="flex flex-col gap-3 lg:col-span-2">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{label(data.recents.titre)}</h3>

            {data.recents.items.length === 0 ? (
              <EmptyState title={t("Rien à signaler", "Nothing to report")} description={t("Aucun élément récent pour le moment.", "There are no recent items yet.")} />
            ) : (
              <ul className="flex flex-col gap-2">
                {data.recents.items.map((d) => (
                  <li key={d.id}>
                    <Link
                      href={d.href}
                      className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:bg-accent lg:p-4"
                    >
                      <AvatarInitials initials={d.initiales} photoId={d.photoId} name={d.nom} size="md" />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-medium leading-tight">{d.nom}</span>
                        <span className="truncate text-xs text-muted-foreground">{d.detail}</span>
                      </div>
                      <StatusBadge status={d.statut} size="sm" />
                      <ChevronRight className="hidden h-4 w-4 text-muted-foreground lg:block" strokeWidth={1.75} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {data.recents.lien && (
              <Link
                href={data.recents.lien.href}
                className="flex w-full items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm font-medium transition-colors hover:bg-accent"
              >
                {label(data.recents.lien.label)}
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            )}
          </section>

          {/* Répartition (occupation, recouvrement…) */}
          <section className="rounded-3xl border border-border bg-card p-5 lg:h-fit">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{label(data.repartition.titre)}</h3>
            <div className="mt-4 flex flex-col gap-4">
              {data.repartition.lignes.map((l) => {
                const pct = l.total > 0 ? Math.round((l.valeur / l.total) * 100) : 0
                return (
                  <div key={l.label} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium">{data.repartition.titre === "Occupation par niveau" ? label(l.label) : l.label}</span>
                      <span className="text-right text-xs text-muted-foreground">
                        {l.valeur.toLocaleString(intl)} / {l.total.toLocaleString(intl)} {label(data.repartition.unite)} · {pct}%
                      </span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      )}
    </DcouShell>
  )
}
