"use client"

import { useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { useChambres, useInfra } from "@/lib/client/stores"
import { errorMessage, uploadFile } from "@/lib/client/api"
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

export default function InfrastructuresPage() {
  const { tickets, infrastructures, planning, intervenants, signaler, majTicket } = useInfra()
  const { batiments } = useChambres()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(vide)
  const [photo, setPhoto] = useState<File | null>(null)
  const [filtre, setFiltre] = useState("Ouverts")
  const [retour, setRetour] = useState<{ type: "success" | "error"; message: string } | null>(null)

  const ouverts = tickets.filter((t) => t.statut !== "Résolu" && t.statut !== "Fermé")
  const visibles = filtre === "Ouverts" ? ouverts : filtre === "Tous" ? tickets : tickets.filter((t) => t.statut === filtre)
  const infraOk = infrastructures.filter((i) => i.etat === "Bon").length

  const agir = async (action: () => Promise<unknown>, succes: string) => {
    try {
      await action()
      setRetour({ type: "success", message: succes })
    } catch (e) {
      setRetour({ type: "error", message: errorMessage(e) })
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
    }, "Ticket créé.")
  }

  return (
    <DcouShell title="Infrastructures & Maintenance" subtitle="Inventaire, signalements et interventions">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatKpiCard
          label="Tickets ouverts"
          valeur={ouverts.length}
          evolution={`dont ${ouverts.filter((t) => t.priorite === "Critique").length} critique(s)`}
          icon={AlertTriangle}
          onClick={() => setFiltre("Ouverts")}
        />
        <StatKpiCard
          label="Tickets résolus"
          valeur={tickets.length - ouverts.length}
          icon={CheckCircle2}
          onClick={() => setFiltre("Résolu")}
        />
        <StatKpiCard label="Non assignés" valeur={ouverts.filter((t) => t.assigneA === "—").length} icon={Wrench} />
        <StatKpiCard
          label="Infrastructures en bon état"
          valeur={infrastructures.length ? `${Math.round((infraOk / infrastructures.length) * 100)}%` : "—"}
          evolution={`${infraOk}/${infrastructures.length} équipements`}
        />
      </section>

      {retour && <ActionNotification type={retour.type} message={retour.message} onDismiss={() => setRetour(null)} />}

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
                  {f}
                </button>
              ))}
            </div>
            <PrimaryButton onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              Nouveau ticket
            </PrimaryButton>
          </div>

          {visibles.length === 0 ? (
            <EmptyState icon={Wrench} title="Aucun ticket" description="Aucun signalement dans cette catégorie." />
          ) : (
            <ul className="flex flex-col gap-2">
              {visibles.map((t) => (
                <li key={t.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{t.id}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${prioriteStyle[t.priorite] ?? prioriteStyle.Normale}`}>
                      {t.priorite}
                    </span>
                    <StatusBadge status={t.statut} size="sm" />
                    {t.photoId && (
                      <a
                        href={`/api/files/${t.photoId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                      >
                        <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Photo
                      </a>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium leading-snug">{t.titre}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {t.cite} · signalé par {t.signalePar} le {t.dateSignalement}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={t.assigneA}
                      aria-label={`Intervenant du ticket ${t.id}`}
                      onChange={(e) => agir(() => majTicket(t.id, { assigneA: e.target.value }), `Ticket ${t.id} assigné.`)}
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none"
                    >
                      <option value="—">Non assigné</option>
                      {intervenants.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                    <select
                      value={t.statut}
                      aria-label={`Statut du ticket ${t.id}`}
                      onChange={(e) =>
                        agir(() => majTicket(t.id, { statut: e.target.value as TicketStatut }), `Ticket ${t.id} : ${e.target.value}.`)
                      }
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none"
                    >
                      {statuts.map((s) => (
                        <option key={s}>{s}</option>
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
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Inventaire</h3>
            <ul className="mt-4 flex flex-col gap-3">
              {infrastructures.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium leading-snug">{i.nom}</span>
                    <span className="text-xs text-muted-foreground">
                      {i.type} · {i.capacite}
                    </span>
                  </div>
                  <StatusBadge status={i.etat} size="sm" />
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Planning de maintenance</h3>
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

      <ModalDialog isOpen={showForm} onClose={() => setShowForm(false)} title="Signaler une panne">
        <form onSubmit={soumettre} className="flex flex-col gap-3 py-1">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Bâtiment">
              <select
                value={form.cite || batiments[0]?.nom || ""}
                onChange={(e) => setForm({ ...form, cite: e.target.value, infra: "" })}
                className={inputClass}
              >
                {batiments.map((b) => (
                  <option key={b.code}>{b.nom}</option>
                ))}
              </select>
            </Field>
            <Field label="Équipement concerné">
              <select value={form.infra} onChange={(e) => setForm({ ...form, infra: e.target.value })} className={inputClass}>
                <option value="">Autre / non listé</option>
                {infrastructures
                  .filter((i) => i.cite === (form.cite || batiments[0]?.nom))
                  .map((i) => (
                    <option key={i.id}>{i.nom}</option>
                  ))}
              </select>
            </Field>
          </div>
          <Field label="Objet">
            <input
              required
              value={form.titre}
              onChange={(e) => setForm({ ...form, titre: e.target.value })}
              placeholder="Ex : Fuite d'eau au Niveau 2…"
              className={inputClass}
            />
          </Field>
          <Field label="Description">
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={`${inputClass} resize-none`}
            />
          </Field>
          <Field label="Priorité">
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
                  {p}
                </button>
              ))}
            </div>
          </Field>
          <FileUploader
            id="photo-ticket"
            label="Photo (facultatif)"
            accept="JPG, PNG"
            fileName={photo?.name}
            onUpload={setPhoto}
            onRemove={() => setPhoto(null)}
          />
          <PrimaryButton type="submit" className="mt-1">
            Créer le ticket
          </PrimaryButton>
        </form>
      </ModalDialog>
    </DcouShell>
  )
}
