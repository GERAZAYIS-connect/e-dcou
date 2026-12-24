"use client"

import { useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { useChambres, useInfra } from "@/lib/client/stores"
import { errorMessage, uploadFile } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { FileUploader } from "@/components/shared/file-uploader"
import { EmptyState } from "@/components/shared/empty-state"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { AlertTriangle, CheckCircle2, ImageIcon, Plus, Wrench } from "lucide-react"
import type { TicketStatut } from "@/lib/types"

const statuts: TicketStatut[] = ["Signalé", "Assigné", "En cours", "Résolu", "Fermé"]
const prioriteStyle: Record<string, string> = {
  Critique: "bg-destructive text-white",
  Haute: "bg-destructive/10 text-destructive",
  Normale: "bg-secondary text-muted-foreground",
}
const vide = { cite: "", infra: "", titre: "", description: "", priorite: "Normale" }

const libelles: Record<string, string> = {
  Signalé: "Reported", Assigné: "Assigned", Critique: "Critical",
  "Hors service": "Out of service", "En maintenance": "Under maintenance",
  Bâtiment: "Building", Sanitaires: "Washrooms", Restauration: "Dining",
  Réseau: "Network", "Espace commun": "Common area",
  "Poste vacant": "Vacant position", "Non précisé": "Not specified",
}

export default function InfrastructuresPage() {
  const { t, s, intl } = useI18n()
  const { tickets, infrastructures, planning, intervenants, signaler, majTicket } = useInfra()
  const { batiments } = useChambres()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(vide)
  const [photo, setPhoto] = useState<File | null>(null)
  const [filtre, setFiltre] = useState("Ouverts")
  const [retour, setRetour] = useState<{ type: "success"; message: [string, string] } | { type: "error"; detail: string } | null>(null)

  const ouverts = tickets.filter((t) => t.statut !== "Résolu" && t.statut !== "Fermé")
  const visibles = filtre === "Ouverts" ? ouverts : filtre === "Tous" ? tickets : tickets.filter((t) => t.statut === filtre)
  const infraOk = infrastructures.filter((i) => i.etat === "Bon").length
  const critiques = ouverts.filter((x) => x.priorite === "Critique").length
  const libelle = (valeur: string) => Object.hasOwn(libelles, valeur) ? t(valeur, libelles[valeur]) : s(valeur)
  const lieu = (valeur: string) => {
    const code = /^Bâtiment ([A-Z])$/.exec(valeur)?.[1]
    return code ? t(valeur, `Building ${code}`) : libelle(valeur)
  }
  const nombre = (n: number) => n.toLocaleString(intl)

  const agir = async (action: () => Promise<unknown>, succes: [string, string]) => {
    try {
      await action()
      setRetour({ type: "success", message: succes })
    } catch (e) {
      setRetour({ type: "error", detail: errorMessage(e) })
    }
  }

  const soumettre = (e: React.FormEvent) => {
    e.preventDefault()
    setShowForm(false)
    void agir(async () => {
      const photoId = photo ? (await uploadFile(photo)).id : undefined
      await signaler({ ...form, cite: form.cite || batiments[0]?.nom, photoId })
      setForm(vide)
      setPhoto(null)
    }, ["Ticket créé.", "Ticket created."])
  }

  return (
    <DcouShell title={t("Infrastructures & Maintenance", "Facilities & Maintenance")} subtitle={t("Inventaire, signalements et interventions", "Inventory, fault reports and maintenance work")}>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatKpiCard
          label={t("Tickets ouverts", "Open tickets")}
          valeur={nombre(ouverts.length)}
          evolution={t(`dont ${nombre(critiques)} critique(s)`, `Including ${nombre(critiques)} critical`)}
          icon={AlertTriangle}
          onClick={() => setFiltre("Ouverts")}
        />
        <StatKpiCard
          label={t("Tickets résolus", "Resolved tickets")}
          valeur={nombre(tickets.length - ouverts.length)}
          icon={CheckCircle2}
          onClick={() => setFiltre("Résolu")}
        />
        <StatKpiCard label={t("Non assignés", "Unassigned")} valeur={nombre(ouverts.filter((x) => x.assigneA === "—").length)} icon={Wrench} />
        <StatKpiCard
          label={t("Infrastructures en bon état", "Facilities in good condition")}
          valeur={infrastructures.length ? (infraOk / infrastructures.length).toLocaleString(intl, { style: "percent" }) : "—"}
          evolution={`${nombre(infraOk)}/${nombre(infrastructures.length)} ${t("équipements", "assets")}`}
        />
      </section>

      {retour && <ActionNotification type={retour.type} message={retour.type === "success" ? t(...retour.message) : t("L’action a échoué.", "The action failed.")} detail={retour.type === "error" ? retour.detail : undefined} onDismiss={() => setRetour(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1">
              {["Ouverts", "Tous", ...statuts].map((f) => (
                <button
                  key={f}
                  onClick={() => setFiltre(f)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    filtre === f ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {f === "Ouverts" ? t("Ouverts", "Open") : f === "Tous" ? t("Tous", "All") : libelle(f)}
                </button>
              ))}
            </div>
            <PrimaryButton onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              {t("Nouveau ticket", "New ticket")}
            </PrimaryButton>
          </div>

          {visibles.length === 0 ? (
            <EmptyState icon={Wrench} title={t("Aucun ticket", "No tickets")} description={t("Aucun signalement dans cette catégorie.", "There are no reports in this category.")} />
          ) : (
            <ul className="flex flex-col gap-2">
              {visibles.map((ticket) => (
                <li key={ticket.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{ticket.id}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${prioriteStyle[ticket.priorite] ?? prioriteStyle.Normale}`}>
                      {libelle(ticket.priorite)}
                    </span>
                    <StatusBadge status={ticket.statut} size="sm" />
                    {ticket.photoId && (
                      <a
                        href={`/api/files/${ticket.photoId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                      >
                        <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t("Photo", "Photo")}
                      </a>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium leading-snug">{ticket.titre}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{ticket.description}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {lieu(ticket.cite)} · {t(`signalé par ${ticket.signalePar} le ${ticket.dateSignalement}`, `reported by ${ticket.signalePar} on ${ticket.dateSignalement}`)}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={ticket.assigneA}
                      aria-label={t(`Intervenant du ticket ${ticket.id}`, `Assignee for ticket ${ticket.id}`)}
                      onChange={(e) => agir(() => majTicket(ticket.id, { assigneA: e.target.value }), [`Ticket ${ticket.id} assigné.`, `Assignment updated for ticket ${ticket.id}.`])}
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none"
                    >
                      <option value="—">{t("Non assigné", "Unassigned")}</option>
                      {intervenants.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                    <select
                      value={ticket.statut}
                      aria-label={t(`Statut du ticket ${ticket.id}`, `Status of ticket ${ticket.id}`)}
                      onChange={(e) => {
                        const statut = e.target.value as TicketStatut
                        void agir(() => majTicket(ticket.id, { statut }), [`Ticket ${ticket.id} : ${statut}.`, `Status updated for ticket ${ticket.id}.`])
                      }}
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none"
                    >
                      {statuts.map((statut) => (
                        <option key={statut} value={statut}>{libelle(statut)}</option>
                      ))}
                    </select>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Inventaire", "Inventory")}</h3>
            <ul className="mt-4 flex flex-col gap-3">
              {infrastructures.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium leading-snug">{i.nom}</span>
                    <span className="text-xs text-muted-foreground">
                      {libelle(i.type)} · {i.capacite}
                    </span>
                  </div>
                  <StatusBadge status={i.etat} size="sm" />
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Planning de maintenance", "Maintenance schedule")}</h3>
            <ul className="mt-4 flex flex-col gap-3">
              {planning.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium leading-snug">{m.titre}</span>
                    <span className="text-xs text-muted-foreground">
                      {m.date} · {m.duree} · {m.technicien}
                    </span>
                  </div>
                  <StatusBadge status={m.statut} size="sm" />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <ModalDialog isOpen={showForm} onClose={() => setShowForm(false)} title={t("Signaler une panne", "Report a fault")}>
        <form onSubmit={soumettre} className="flex flex-col gap-3 py-1">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Bâtiment", "Building")}>
              <select
                value={form.cite || batiments[0]?.nom || ""}
                onChange={(e) => setForm({ ...form, cite: e.target.value, infra: "" })}
                className={inputClass}
              >
                {batiments.map((b) => (
                  <option key={b.code} value={b.nom}>{lieu(b.nom)}</option>
                ))}
              </select>
            </Field>
            <Field label={t("Équipement concerné", "Affected equipment")}>
              <select value={form.infra} onChange={(e) => setForm({ ...form, infra: e.target.value })} className={inputClass}>
                <option value="">{t("Autre / non listé", "Other / not listed")}</option>
                {infrastructures
                  .filter((i) => i.cite === (form.cite || batiments[0]?.nom))
                  .map((i) => (
                    <option key={i.id}>{i.nom}</option>
                  ))}
              </select>
            </Field>
          </div>
          <Field label={t("Objet", "Subject")}>
            <input
              required
              value={form.titre}
              onChange={(e) => setForm({ ...form, titre: e.target.value })}
              placeholder={t("Ex : Fuite d'eau au Niveau 2…", "E.g. Water leak on level 2…")}
              className={inputClass}
            />
          </Field>
          <Field label={t("Description", "Description")}>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={`${inputClass} resize-none`}
            />
          </Field>
          <Field label={t("Priorité", "Priority")}>
            <div className="flex gap-2">
              {["Normale", "Haute", "Critique"].map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={form.priorite === p}
                  onClick={() => setForm({ ...form, priorite: p })}
                  className={`flex-1 rounded-full py-2 text-xs font-medium transition-colors ${
                    form.priorite !== p
                      ? "bg-secondary text-muted-foreground"
                      : p === "Critique"
                        ? "bg-destructive text-white"
                        : "bg-primary text-primary-foreground"
                  }`}
                >
                  {libelle(p)}
                </button>
              ))}
            </div>
          </Field>
          <FileUploader
            id="photo-ticket"
            label={t("Photo (facultatif)", "Photo (optional)")}
            accept="JPG, PNG"
            fileName={photo?.name}
            onUpload={setPhoto}
            onRemove={() => setPhoto(null)}
          />
          <PrimaryButton type="submit" className="mt-1">
            {t("Créer le ticket", "Create ticket")}
          </PrimaryButton>
        </form>
      </ModalDialog>
    </DcouShell>
  )
}
