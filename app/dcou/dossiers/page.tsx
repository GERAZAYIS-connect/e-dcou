"use client"

import { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { DcouShell } from "@/components/dcou-shell"
import { useSession } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { INSTRUCTION } from "@/lib/types"
import { ActionNotification } from "@/components/shared/action-notification"
import { useDossiersStore, exportDossiersToCsv } from "@/lib/dossier-store"
import { ChevronRight, Download } from "lucide-react"
import { useI18n } from "@/lib/i18n/client"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatRouteDate, type BilingualText } from "./route-i18n"
import { FilterSearchBar } from "@/components/shared/filter-search-bar"
import { EmptyState } from "@/components/shared/empty-state"
import { AvatarInitials } from "@/components/shared/avatar-initials"

const filtresStatut = ["Tous", "Soumis", "En examen", "Retenu", "Attribué", "Refusé"]

export default function DossiersPage() {
  return (
    <Suspense>
      <Dossiers />
    </Suspense>
  )
}

function Dossiers() {
  const { t, s, intl, locale } = useI18n()
  const { dossiers, attribuerAuto } = useDossiersStore()
  const { user } = useSession()
  const [retour, setRetour] = useState<BilingualText | null>(null)
  const enAttente = dossiers.filter((d) => d.statut === "Retenu" && !d.chambre).length
  const instruit = !!user && INSTRUCTION.includes(user.role)
  const params = useSearchParams()
  const q = params.get("q") ?? ""
  const [filtre, setFiltre] = useState(params.get("statut") ?? "Tous")
  const [recherche, setRecherche] = useState(q)

  // La recherche globale de l'en-tête arrive par l'URL, y compris quand la page est déjà ouverte.
  useEffect(() => setRecherche(q), [q])
  const [showFiltres, setShowFiltres] = useState(false)
  const [filtreCite, setFiltreCite] = useState("Toutes")

  const cites = ["Toutes", ...Array.from(new Set(dossiers.map((d) => d.cite)))]

  const dossiersFiltres = dossiers.filter((d) => {
    const matchStatut = filtre === "Tous" || d.statut === filtre
    const matchCite = filtreCite === "Toutes" || d.cite === filtreCite
    const query = recherche.toLowerCase().trim()
    const matchRecherche =
      !query ||
      d.nom.toLowerCase().includes(query) ||
      (d.prenom && d.prenom.toLowerCase().includes(query)) ||
      d.matricule.toLowerCase().includes(query) ||
      d.numero.toLowerCase().includes(query)
    return matchStatut && matchCite && matchRecherche
  })

  // Dynamic KPI counts
  const totalCount = dossiers.length
  const enAttenteCount = dossiers.filter((d) => d.statut === "Soumis" || d.statut === "En examen").length
  const attribuesCount = dossiers.filter((d) => d.statut === "Attribué").length
  const refusesCount = dossiers.filter((d) => d.statut === "Refusé").length

  const summaryCards = [
    { label: t("Tous les dossiers", "All applications"), key: "Tous", count: totalCount },
    { label: t("En cours / Soumis", "Under review / Submitted"), key: "Soumis", count: enAttenteCount },
    { label: t("Attribués", "Assigned"), key: "Attribué", count: attribuesCount },
    { label: t("Refusés", "Rejected"), key: "Refusé", count: refusesCount },
  ]

  const pills = filtresStatut.map((statut) => ({
    label: statut === "Tous" ? t("Tous", "All") : s(statut),
    value: statut,
    count: statut === "Tous" ? dossiers.length : dossiers.filter((d) => d.statut === statut).length,
  }))

  const handleExportCsv = () => {
    exportDossiersToCsv(dossiersFiltres, locale)
  }

  return (
    <DcouShell title={t("Dossiers", "Applications")} subtitle={t("Gestion & Instruction des demandes de logement · Rentrée 2025", "Housing application management and review · 2025 intake")}>
      {/* Compteurs rapides dynamiques */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {summaryCards.map((f) => {
          const isActive = filtre === f.key
          return (
            <button
              key={f.key}
              onClick={() => setFiltre(f.key)}
              className={`rounded-3xl border p-4 text-left transition-all duration-200 lg:p-5 ${
                isActive
                  ? "border-primary bg-primary text-primary-foreground shadow-md"
                  : "border-border bg-card hover:border-primary/40 hover:bg-accent/40"
              }`}
            >
              <p
                className={`text-xs ${
                  isActive ? "text-primary-foreground/80 font-medium" : "text-muted-foreground"
                }`}
              >
                {f.label}
              </p>
              <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">
                {f.count.toLocaleString(t("fr-FR", intl))}
              </p>
            </button>
          )
        })}
      </section>

      {retour && <ActionNotification type="info" message={t(...retour)} onDismiss={() => setRetour(null)} />}

      {/* Barre de Recherche & Filtres Unifiée */}
      <FilterSearchBar
        searchQuery={recherche}
        onSearchChange={setRecherche}
        searchPlaceholder={t("Rechercher par nom, matricule ou n° dossier…", "Search by name, student ID or application number…")}
        pills={pills}
        activePill={filtre}
        onPillChange={setFiltre}
        showFilterToggle={true}
        isFilterOpen={showFiltres}
        onToggleFilter={() => setShowFiltres(!showFiltres)}
        actions={
          <>
            {instruit && enAttente > 0 && (
              <button
                onClick={() =>
                  attribuerAuto().then(
                    (r) => setRetour([
                      `${r.attribues} chambre(s) attribuée(s) automatiquement${r.enAttente ? `, ${r.enAttente} dossier(s) restent en liste d'attente faute de place` : ""}.`,
                      `${r.attribues} ${r.attribues === 1 ? "room was" : "rooms were"} assigned automatically.${r.enAttente ? ` ${r.enAttente} ${r.enAttente === 1 ? "application remains" : "applications remain"} on the waiting list because no rooms were available.` : ""}`,
                    ]),
                    (e) => setRetour([errorMessage(e), "Rooms could not be assigned automatically."]),
                  )
                }
                title={t("Attribuer une chambre aux dossiers retenus qui n'en ont pas encore", "Assign rooms to approved applications that do not yet have one")}
                className="flex items-center gap-1.5 rounded-full bg-brand px-4 py-2.5 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-hover"
              >
                {t(`Attribuer les chambres (${enAttente})`, `Assign rooms (${enAttente})`)}
              </button>
            )}
            <button
              onClick={handleExportCsv}
              title={t("Télécharger la liste au format CSV", "Download the list as a CSV")}
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:bg-accent hover:border-primary/30"
            >
              <Download className="h-4 w-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">{t("Exporter CSV", "Export CSV")}</span>
            </button>
          </>
        }
      />

      {/* Panneau de filtres avancés */}
      {showFiltres && (
        <section className="rounded-3xl border border-border bg-card p-5 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Filtres par Cité Universitaire", "Filter by university residence")}
            </h3>
            {(filtre !== "Tous" || filtreCite !== "Toutes") && (
              <button
                onClick={() => {
                  setFiltre("Tous")
                  setFiltreCite("Toutes")
                }}
                className="text-xs font-medium text-primary transition-colors hover:underline"
              >
                {t("Réinitialiser les filtres", "Reset filters")}
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {cites.map((c) => (
              <button
                key={c}
                onClick={() => setFiltreCite(c)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                  filtreCite === c
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary text-secondary-foreground hover:bg-accent"
                }`}
              >
                {c === "Toutes" ? t("Toutes", "All") : c}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Résultat du filtre */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {t(
            `${dossiersFiltres.length} dossier${dossiersFiltres.length > 1 ? "s" : ""} affiché${dossiersFiltres.length > 1 ? "s" : ""} sur ${dossiers.length}`,
            `Showing ${dossiersFiltres.length} of ${dossiers.length} ${dossiers.length === 1 ? "application" : "applications"}`,
          )}
        </span>
        {(filtre !== "Tous" || filtreCite !== "Toutes" || recherche) && (
          <button
            onClick={() => {
              setFiltre("Tous")
              setFiltreCite("Toutes")
              setRecherche("")
            }}
            className="hover:text-foreground underline"
          >
            {t("Effacer tous les critères", "Clear all criteria")}
          </button>
        )}
      </div>

      {/* Tableau — desktop */}
      <section className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="px-5 py-3.5 font-medium">{t("Étudiant", "Student")}</th>
              <th className="px-5 py-3.5 font-medium">{t("N° dossier", "Application no.")}</th>
              <th className="px-5 py-3.5 font-medium">{t("Cité demandée", "Requested university residence")}</th>
              <th className="px-5 py-3.5 font-medium">{t("Dépôt", "Submitted on")}</th>
              <th className="px-5 py-3.5 font-medium">{t("Statut", "Status")}</th>
              <th className="px-5 py-3.5 font-medium">{t("Hébergement", "Accommodation")}</th>
              <th className="px-5 py-3.5" />
            </tr>
          </thead>
          <tbody>
            {dossiersFiltres.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8">
                  <EmptyState
                    title={t("Aucun dossier trouvé", "No applications found")}
                    description={t("Modifiez vos critères de recherche ou réinitialisez les filtres pour afficher des dossiers.", "Change your search criteria or reset the filters to see applications.")}
                    action={
                      <button
                        onClick={() => {
                          setFiltre("Tous")
                          setFiltreCite("Toutes")
                          setRecherche("")
                        }}
                        className="rounded-full bg-secondary px-4 py-2 text-xs font-medium text-foreground hover:bg-accent"
                      >
                        {t("Réinitialiser la recherche", "Reset search")}
                      </button>
                    }
                  />
                </td>
              </tr>
            ) : (
              dossiersFiltres.map((d) => (
                <tr
                  key={d.numero}
                  className="cursor-pointer border-b border-border last:border-0 transition-colors hover:bg-accent/40"
                >
                  <td className="px-5 py-3.5">
                    <Link href={`/dcou/dossiers/${d.numero}`} className="flex items-center gap-3">
                      <AvatarInitials initials={d.initiales} photoId={d.photoId} name={d.nom} size="sm" />
                      <div className="flex flex-col">
                        <span className="font-medium hover:underline">{d.nom} {d.prenom || ""}</span>
                        <span className="text-xs text-muted-foreground">{d.matricule}</span>
                      </div>
                    </Link>
                  </td>
                  <td className="px-5 py-3.5 text-muted-foreground font-mono text-xs">
                    <Link href={`/dcou/dossiers/${d.numero}`}>{d.numero}</Link>
                  </td>
                  <td className="px-5 py-3.5">{d.cite}</td>
                  <td className="px-5 py-3.5 text-muted-foreground">{formatRouteDate(d.date, intl)}</td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={d.statut} size="sm" showIcon />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-muted-foreground">
                    {d.chambre ? (
                      <span className="font-medium text-foreground">{t(`Chambre ${d.chambre.numero}`, `Room ${d.chambre.numero}`)}</span>
                    ) : (
                      <span>{t("Non attribuée", "Not assigned")}</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link href={`/dcou/dossiers/${d.numero}`} aria-label={t(`Ouvrir le dossier ${d.numero}`, `Open application ${d.numero}`)}>
                      <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground transition-transform hover:translate-x-0.5" strokeWidth={1.75} />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* Liste — mobile */}
      {dossiersFiltres.length === 0 ? (
        <div className="lg:hidden">
          <EmptyState
            title={t("Aucun dossier trouvé", "No applications found")}
            description={t("Modifiez vos critères de recherche ou réinitialisez les filtres.", "Change your search criteria or reset the filters.")}
            action={
              <button
                onClick={() => {
                  setFiltre("Tous")
                  setFiltreCite("Toutes")
                  setRecherche("")
                }}
                className="rounded-full bg-secondary px-4 py-2 text-xs font-medium text-foreground hover:bg-accent"
              >
                {t("Réinitialiser", "Reset")}
              </button>
            }
          />
        </div>
      ) : (
        <ul className="flex flex-col gap-2 lg:hidden">
          {dossiersFiltres.map((d) => (
            <li key={d.numero}>
              <Link
                href={`/dcou/dossiers/${d.numero}`}
                className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:bg-accent"
              >
                <AvatarInitials initials={d.initiales} photoId={d.photoId} name={d.nom} size="md" />
                <div className="flex flex-1 flex-col">
                  <span className="text-sm font-medium leading-tight">{d.nom}</span>
                  <span className="text-xs text-muted-foreground">
                    {d.matricule} · {d.cite}
                  </span>
                  {d.chambre && (
                    <span className="text-[11px] font-medium text-primary">{t(`Chambre ${d.chambre.numero}`, `Room ${d.chambre.numero}`)}</span>
                  )}
                </div>
                <StatusBadge status={d.statut} size="sm" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DcouShell>
  )
}
