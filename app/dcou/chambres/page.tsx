"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { useCampagne, useChambres, useSession } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { Building2, DoorOpen, Wrench, Users, Plus, Trash2, Search, Phone } from "lucide-react"
import type { BuildingData } from "@/components/three/campus-canvas"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { EmptyState } from "@/components/shared/empty-state"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { INSTRUCTION, type ChambreItem } from "@/lib/types"

const CampusCanvas3D = dynamic(
  () => import("@/components/three/campus-canvas").then((m) => m.CampusCanvas3D),
  { ssr: false, loading: () => <div className="h-72 w-full animate-pulse rounded-2xl bg-secondary sm:h-84" /> },
)

const PAR_PAGE = 30

export default function ChambresPage() {
  const { t, s, intl } = useI18n()
  const { batiments, chambres, creer, modifier, supprimer, liberer } = useChambres()
  const { user } = useSession()
  const maquette = useCampagne()?.maquette3d
  // Le concierge consulte son bâtiment ; le registre n'est modifiable que par l'administration.
  const gere = !!user && INSTRUCTION.includes(user.role)
  const residents = chambres.flatMap((c) => c.occupants.map((o) => ({ ...o, chambre: c.numero, bloc: c.bloc })))
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingData | null>(null)
  const [filtreBatiment, setFiltreBatiment] = useState("Tous")
  const [filtreStatut, setFiltreStatut] = useState("Tous")
  const [recherche, setRecherche] = useState("")
  const [limite, setLimite] = useState(PAR_PAGE)
  const [detail, setDetail] = useState<string | null>(null)
  const [creation, setCreation] = useState(false)
  const [nouvelle, setNouvelle] = useState({ batiment: "", bloc: "Niveau 1", numero: "", capacite: 2 })
  const [retour, setRetour] = useState<{ type: "success"; message: [string, string] } | { type: "error"; detail: string } | null>(null)

  const niveau = (bloc: string) => {
    if (bloc === "Rez-de-chaussée") return t(bloc, "Ground floor")
    const numero = /^Niveau (\d+)$/.exec(bloc)?.[1]
    return numero ? t(bloc, `Level ${numero}`) : bloc
  }
  const nomBatiment = (b: (typeof batiments)[number]) =>
    b.nom === `Bâtiment ${b.code}` ? t(b.nom, `Building ${b.code}`) : b.nom
  const loyer = (aJour: boolean) => aJour ? t("Loyer soldé", "Rent paid in full") : t("Solde restant", "Outstanding balance")
  const nombre = (n: number) => n.toLocaleString(intl)
  const pourcentage = (n: number) => (n / 100).toLocaleString(intl, { style: "percent" })

  const total = batiments.reduce((s, b) => s + b.total, 0)
  const occupe = batiments.reduce((s, b) => s + b.occupe, 0)
  const enMaintenance = chambres.filter((c) => c.statut === "Maintenance").length

  const cites = useMemo(() => {
    const map = new Map<string, typeof batiments>()
    batiments.forEach((b) => map.set(b.cite, [...(map.get(b.cite) ?? []), b]))
    return [...map.entries()]
  }, [batiments])

  // Un clic sur un bâtiment de la maquette 3D filtre le registre.
  const batimentActif = selectedBuilding?.code ?? filtreBatiment
  const filtrees = chambres.filter(
    (c) =>
      (batimentActif === "Tous" || c.batiment === batimentActif) &&
      (filtreStatut === "Tous" || c.statut === filtreStatut) &&
      (!recherche || c.numero.toLowerCase().includes(recherche.toLowerCase())),
  )
  const ouverte: ChambreItem | undefined = chambres.find((c) => c.numero === detail)

  const agir = async (action: () => Promise<unknown>, succes: [string, string]) => {
    try {
      await action()
      setRetour({ type: "success", message: succes })
    } catch (e) {
      setRetour({ type: "error", detail: errorMessage(e) })
    }
  }

  return (
    <DcouShell
      title={gere ? t("Cités & chambres", "Residence halls & rooms") : batiments[0] ? nomBatiment(batiments[0]) : t("Mon bâtiment", "My building")}
      subtitle={gere ? t("Registre numérique du parc d'hébergement · Cartographie 3D", "Student accommodation register · 3D map") : t(`${batiments[0]?.cite ?? ""} · chambres et résidents`, `${batiments[0]?.cite ?? ""} · rooms and students`)}
    >
      {gere && maquette && (
        <CampusCanvas3D
          registre={batiments}
          selectedCode={selectedBuilding?.code}
          onSelectBuilding={(b) => {
            setSelectedBuilding(b)
            setLimite(PAR_PAGE)
          }}
        />
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {gere ? (
          <StatKpiCard label={t("Bâtiments", "Buildings")} valeur={nombre(batiments.length)} icon={Building2} description={t(`${nombre(cites.length)} cité${cites.length === 1 ? "" : "s"}`, `${nombre(cites.length)} residence hall${cites.length === 1 ? "" : "s"}`)} />
        ) : (
          <StatKpiCard label={t("Chambres", "Rooms")} valeur={nombre(chambres.length)} icon={Building2} description={batiments[0]?.type ? t(`Type ${batiments[0].type.toLowerCase()}`, `Type: ${s(batiments[0].type)}`) : undefined} />
        )}
        <StatKpiCard label={t("Lits totaux", "Total beds")} valeur={nombre(total)} icon={DoorOpen} unite={t("places", "places")} />
        <StatKpiCard
          label={t("Lits occupés", "Occupied beds")}
          valeur={nombre(occupe)}
          icon={Users}
          evolution={total ? t(`${pourcentage(100 * occupe / total)} taux global`, `${pourcentage(100 * occupe / total)} overall occupancy`) : undefined}
          tendance="up"
        />
        <StatKpiCard label={t("Chambres en maintenance", "Rooms under maintenance")} valeur={nombre(enMaintenance)} icon={Wrench} />
      </section>

      {/* Détail par cité */}
      <section hidden={!gere} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {cites.map(([cite, bats]) => {
          const capacite = bats.reduce((s, b) => s + b.total, 0)
          const o = bats.reduce((s, b) => s + b.occupe, 0)
          const pct = capacite ? Math.round((o / capacite) * 100) : 0
          return (
            <div key={cite} className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold tracking-tight">{cite}</h3>
                  <p className="text-xs text-muted-foreground">
                    {nombre(o)}/{nombre(capacite)} {t("lits", "beds")} · {pourcentage(pct)}
                  </p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  <Building2 className="h-5 w-5" strokeWidth={1.75} />
                </div>
              </div>
              <Progress value={pct} className="h-2" />
              <div className="flex flex-col gap-2">
                {bats.map((b) => (
                  <button
                    key={b.code}
                    onClick={() => {
                      setSelectedBuilding(null)
                      setFiltreBatiment(b.code)
                    }}
                    className="flex items-center justify-between rounded-lg px-1 text-left text-xs transition-colors hover:bg-accent"
                  >
                    <span className="text-muted-foreground">
                      {nomBatiment(b)} · {s(b.type)} · {b.concierge === "Poste vacant" ? t(b.concierge, "Vacant position") : b.concierge}
                    </span>
                    <span className="font-medium">
                      {nombre(b.occupe)}/{nombre(b.total)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </section>

      {retour && <ActionNotification type={retour.type} message={retour.type === "success" ? t(...retour.message) : t("L’action a échoué.", "The action failed.")} detail={retour.type === "error" ? retour.detail : undefined} onDismiss={() => setRetour(null)} />}

      {/* Résidents du bâtiment — vue concierge */}
      {!gere && (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Résidents", "Students")} ({nombre(residents.length)})
          </h3>
          {residents.length === 0 ? (
            <EmptyState icon={Users} title={t("Aucun résident", "No students")} description={t("Aucune chambre de ce bâtiment n'est encore attribuée.", "No rooms in this building have been assigned yet.")} />
          ) : (
            <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
              {residents.map((r) => (
                <li key={r.dossier} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
                  <AvatarInitials initials={r.nom.split(" ").map((x) => x[0]).join("")} photoId={r.photoId} name={r.nom} size="md" />
                  <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-xl bg-secondary text-xs font-semibold">
                    {r.chambre}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium leading-tight">{r.nom}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {r.matricule} · {niveau(r.bloc)}
                    </span>
                    {r.telephone && (
                      <a href={`tel:${r.telephone.replace(/\s/g, "")}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                        <Phone className="h-3 w-3" strokeWidth={1.75} />
                        {r.telephone}
                      </a>
                    )}
                  </div>
                  <StatusBadge status={r.aJour ? "Loyer soldé" : "Solde restant"} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Registre des chambres */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Registre des chambres", "Room register")} ({nombre(filtrees.length)})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2">
              <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder={t("N° de chambre", "Room number")}
                aria-label={t("Rechercher une chambre", "Search rooms")}
                className="w-28 bg-transparent text-sm outline-none"
              />
            </div>
            <select
              hidden={!gere}
              value={batimentActif}
              onChange={(e) => {
                setSelectedBuilding(null)
                setFiltreBatiment(e.target.value)
                setLimite(PAR_PAGE)
              }}
              aria-label={t("Filtrer par bâtiment", "Filter by building")}
              className="rounded-full border border-border bg-card px-3 py-2 text-sm outline-none"
            >
              <option value="Tous">{t("Tous", "All buildings")}</option>
              {batiments.map((b) => (
                <option key={b.code} value={b.code}>
                  {nomBatiment(b)}
                </option>
              ))}
            </select>
            <select
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
              aria-label={t("Filtrer par statut", "Filter by status")}
              className="rounded-full border border-border bg-card px-3 py-2 text-sm outline-none"
            >
              {["Tous", "Disponible", "Complète", "Maintenance"].map((statut) => (
                <option key={statut} value={statut}>{statut === "Tous" ? t("Tous", "All statuses") : s(statut)}</option>
              ))}
            </select>
            <PrimaryButton
              hidden={!gere}
              onClick={() => {
                setNouvelle({ ...nouvelle, batiment: batiments[0]?.code ?? "" })
                setCreation(true)
              }}
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              {t("Chambre", "Room")}
            </PrimaryButton>
          </div>
        </div>

        {filtrees.length === 0 ? (
          <EmptyState title={t("Aucune chambre", "No rooms")} description={t("Aucune chambre ne correspond à ces filtres.", "No rooms match these filters.")} />
        ) : (
          <div className="overflow-hidden rounded-3xl border border-border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium lg:px-5">{t("Chambre", "Room")}</th>
                  <th className="hidden px-5 py-3 font-medium lg:table-cell">{t("Cité", "Residence hall")}</th>
                  <th className="hidden px-5 py-3 font-medium sm:table-cell">{t("Niveau", "Level")}</th>
                  <th className="px-4 py-3 font-medium lg:px-5">{t("Occupation", "Occupancy")}</th>
                  <th className="px-4 py-3 font-medium lg:px-5">{t("Statut", "Status")}</th>
                </tr>
              </thead>
              <tbody>
                {filtrees.slice(0, limite).map((ch) => (
                  <tr
                    key={ch.numero}
                    onClick={() => setDetail(ch.numero)}
                    className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-accent"
                  >
                    <td className="px-4 py-3 font-medium lg:px-5">{ch.numero}</td>
                    <td className="hidden px-5 py-3 lg:table-cell">{ch.cite}</td>
                    <td className="hidden px-5 py-3 text-muted-foreground sm:table-cell">{niveau(ch.bloc)}</td>
                    <td className="px-4 py-3 text-muted-foreground lg:px-5">
                      {ch.occupee}/{ch.capacite} {t("lits", "beds")}
                    </td>
                    <td className="px-4 py-3 lg:px-5">
                      <StatusBadge status={ch.statut} size="sm" showIcon />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filtrees.length > limite && (
          <button
            onClick={() => setLimite(limite + PAR_PAGE)}
            className="rounded-2xl bg-secondary px-4 py-3 text-sm font-medium transition-colors hover:bg-accent"
          >
            {t(`Afficher plus (${nombre(filtrees.length - limite)} restantes)`, `Show more (${nombre(filtrees.length - limite)} remaining)`)}
          </button>
        )}
      </section>

      {/* Fiche chambre */}
      <ModalDialog
        isOpen={!!ouverte}
        onClose={() => setDetail(null)}
        title={`${t("Chambre", "Room")} ${ouverte?.numero ?? ""}`}
        subtitle={ouverte ? `${ouverte.cite} · ${t("Bâtiment", "Building")} ${ouverte.batiment} · ${niveau(ouverte.bloc)} · ${s(ouverte.type)}` : ""}
      >
        {ouverte && (
          <div className="flex flex-col gap-4 py-1">
            <div className="flex items-center justify-between">
              <StatusBadge status={ouverte.statut} showIcon />
              <span className="text-sm text-muted-foreground">
                {ouverte.occupee}/{ouverte.capacite} {t("lits occupés", "beds occupied")}
              </span>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("Occupants", "Students")}</p>
              {ouverte.occupants.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t("Chambre vide.", "This room is empty.")}</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-2">
                  {ouverte.occupants.map((o) => (
                    <li key={o.dossier} className="flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2">
                      {gere ? (
                        <Link href={`/dcou/dossiers/${o.dossier}`} className="text-sm font-medium hover:underline">
                          {o.nom}
                          <span className="ml-2 text-xs font-normal text-muted-foreground">{o.dossier}</span>
                        </Link>
                      ) : (
                        <span className="flex flex-col text-sm font-medium">
                          {o.nom}
                          <span className="text-xs font-normal text-muted-foreground">
                            {o.matricule}
                            {o.telephone ? ` · ${o.telephone}` : ""} · {loyer(o.aJour)}
                          </span>
                        </span>
                      )}
                      <button
                        hidden={!gere}
                        onClick={() => {
                          if (window.confirm(t(`Libérer la place de ${o.nom} dans la chambre ${ouverte.numero} ?`, `Remove ${o.nom} from room ${ouverte.numero}?`)))
                            void agir(() => liberer(o.dossier), [`Place de ${o.nom} libérée.`, `${o.nom} was removed from the room.`])
                        }}
                        className="rounded-full border border-border px-3 py-1 text-xs font-medium hover:bg-accent"
                      >
                        {t("Libérer", "Remove from room")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {!gere && (
              <p className="rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
                {t("Une anomalie dans cette chambre ? Signalez-la depuis « Pannes & maintenance » : l'administration décidera d'une mise en maintenance.", "Is there a problem with this room? Report it under “Faults & maintenance”. The administration will decide whether to take the room out of service.")}
              </p>
            )}
            <Field label={t("Capacité (lits)", "Capacity (beds)")} className={gere ? "" : "hidden"}>
              <select
                value={ouverte.capacite}
                onChange={(e) =>
                  agir(() => modifier(ouverte.numero, { capacite: Number(e.target.value) }), ["Capacité mise à jour.", "Capacity updated."])
                }
                className={inputClass}
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n} disabled={n < ouverte.occupee}>
                    {n}
                  </option>
                ))}
              </select>
            </Field>

            <div className={gere ? "flex flex-wrap gap-2" : "hidden"}>
              <button
                onClick={() =>
                  agir(
                    () => modifier(ouverte.numero, { maintenance: ouverte.statut !== "Maintenance" }),
                    ouverte.statut === "Maintenance" ? ["Chambre remise en service.", "Room returned to service."] : ["Chambre placée en maintenance.", "Room marked as under maintenance."],
                  )
                }
                className="flex flex-1 items-center justify-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm font-medium hover:bg-accent"
              >
                <Wrench className="h-4 w-4" strokeWidth={1.75} />
                {ouverte.statut === "Maintenance" ? t("Remettre en service", "Return to service") : t("Mettre en maintenance", "Mark as under maintenance")}
              </button>
              <button
                disabled={ouverte.occupee > 0}
                title={ouverte.occupee > 0 ? t("Impossible : chambre occupée", "Cannot delete an occupied room") : undefined}
                onClick={() => {
                  if (window.confirm(t(`Supprimer définitivement la chambre ${ouverte.numero} du registre ?`, `Permanently delete room ${ouverte.numero} from the register?`))) {
                    setDetail(null)
                    void agir(() => supprimer(ouverte.numero), [`Chambre ${ouverte.numero} supprimée.`, `Room ${ouverte.numero} deleted.`])
                  }
                }}
                className="flex items-center justify-center gap-2 rounded-full border border-destructive/30 px-4 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                {t("Supprimer", "Delete")}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Création */}
      <ModalDialog isOpen={creation} onClose={() => setCreation(false)} title={t("Ajouter une chambre au registre", "Add a room to the register")}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setCreation(false)
            void agir(() => creer(nouvelle), [`Chambre ${nouvelle.numero} ajoutée.`, `Room ${nouvelle.numero} added.`])
          }}
          className="flex flex-col gap-3 py-1"
        >
          <Field label={t("Bâtiment", "Building")}>
            <select
              value={nouvelle.batiment}
              onChange={(e) => setNouvelle({ ...nouvelle, batiment: e.target.value })}
              className={inputClass}
            >
              {batiments.map((b) => (
                <option key={b.code} value={b.code}>
                  {nomBatiment(b)} — {b.cite}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Niveau", "Level")}>
              <select
                value={nouvelle.bloc}
                onChange={(e) => setNouvelle({ ...nouvelle, bloc: e.target.value })}
                className={inputClass}
              >
                {["Rez-de-chaussée", "Niveau 1", "Niveau 2", "Niveau 3"].map((n) => (
                  <option key={n} value={n}>{niveau(n)}</option>
                ))}
              </select>
            </Field>
            <Field label={t("Capacité", "Capacity")}>
              <input
                type="number"
                min={1}
                max={4}
                value={nouvelle.capacite}
                onChange={(e) => setNouvelle({ ...nouvelle, capacite: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={t("Numéro de chambre", "Room number")}>
            <input
              required
              value={nouvelle.numero}
              onChange={(e) => setNouvelle({ ...nouvelle, numero: e.target.value.toUpperCase() })}
              placeholder={`${nouvelle.batiment || "A"}-120`}
              pattern="[A-Z]-\d{3}"
              title={t("Format : lettre du bâtiment, tiret, trois chiffres (ex. A-120)", "Format: building letter, hyphen, three digits (e.g. A-120)")}
              className={inputClass}
            />
          </Field>
          <PrimaryButton type="submit" className="mt-2">
            {t("Ajouter la chambre", "Add room")}
          </PrimaryButton>
        </form>
      </ModalDialog>
    </DcouShell>
  )
}
