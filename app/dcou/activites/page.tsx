"use client"

import { useState } from "react"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { useActivites, useChambres, useSession } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { EmptyState } from "@/components/shared/empty-state"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { CalendarDays, Clock, MapPin, Plus, Users } from "lucide-react"

const categories = ["Sportif", "Culturel", "Académique", "Associatif", "Annonce"]
const vide = { titre: "", categorie: "Sportif", cite: "Tous bâtiments", date: "", heure: "", capacite: 0, description: "" }

export default function ActivitesPage() {
  const { activites, associations, publier } = useActivites()
  const { batiments } = useChambres()
  // Un concierge publie pour son bâtiment uniquement.
  const concierge = useSession().user?.role === "CONCIERGE"
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(vide)
  const [retour, setRetour] = useState<{ type: "success" | "error"; message: string } | null>(null)

  const evenements = activites.filter((a) => a.categorie !== "Annonce")
  const inscrits = evenements.reduce((s, a) => s + a.inscrits, 0)
  const places = evenements.reduce((s, a) => s + a.capacite, 0)

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await publier(form)
      setShowForm(false)
      setForm(vide)
      setRetour({ type: "success", message: "Activité publiée : elle est visible dans l'espace étudiant." })
    } catch (err) {
      setRetour({ type: "error", message: errorMessage(err) })
    }
  }

  return (
    <DcouShell title="Activités & Vie des cités" subtitle="Événements, annonces et associations">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatKpiCard label="Activités publiées" valeur={activites.length} icon={CalendarDays} />
        <StatKpiCard label="Participants inscrits" valeur={inscrits.toLocaleString("fr-FR")} icon={Users} />
        <StatKpiCard label="Associations actives" valeur={associations.filter((a) => a.actif).length} />
        <StatKpiCard label="Taux de remplissage" valeur={places ? `${Math.round((inscrits / places) * 100)}%` : "—"} />
      </section>

      {retour && <ActionNotification type={retour.type} message={retour.message} onDismiss={() => setRetour(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Calendrier</h3>
            <PrimaryButton onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              Publier une activité
            </PrimaryButton>
          </div>

          {activites.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Aucune activité" description="Publiez le premier événement." />
          ) : (
            <ul className="flex flex-col gap-2">
              {activites.map((a) => {
                const pct = a.capacite > 0 ? Math.round((a.inscrits / a.capacite) * 100) : 0
                return (
                  <li key={a.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                        {a.categorie}
                      </span>
                      <StatusBadge status={a.statut} size="sm" />
                    </div>
                    <p className="text-sm font-semibold leading-snug">{a.titre}</p>
                    <p className="text-xs text-muted-foreground">{a.description}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {a.date}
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
                          {a.inscrits}/{a.capacite}
                        </span>
                      )}
                    </div>
                    {a.capacite > 0 && <Progress value={pct} className="h-1.5" />}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 lg:h-fit">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Associations</h3>
          <ul className="mt-4 flex flex-col gap-3">
            {associations.map((a) => (
              <li key={a.nom} className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">{a.nom}</span>
                <span className="text-xs text-muted-foreground">
                  {a.cite} · {a.membres} membres · Président : {a.president}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ModalDialog isOpen={showForm} onClose={() => setShowForm(false)} title="Publier une activité ou une annonce">
        <form onSubmit={soumettre} className="flex flex-col gap-3 py-1">
          <Field label="Titre">
            <input
              required
              value={form.titre}
              onChange={(e) => setForm({ ...form, titre: e.target.value })}
              placeholder="Ex : Tournoi de basketball…"
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Catégorie">
              <select
                value={form.categorie}
                onChange={(e) => setForm({ ...form, categorie: e.target.value })}
                className={inputClass}
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Lieu / public">
              <select
                value={concierge ? batiments[0]?.nom ?? "" : form.cite}
                onChange={(e) => setForm({ ...form, cite: e.target.value })}
                className={inputClass}
              >
                {!concierge && <option>Tous bâtiments</option>}
                {batiments.map((b) => (
                  <option key={b.code}>{b.nom}</option>
                ))}
              </select>
            </Field>
            <Field label="Date">
              <input
                required
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Heure">
              <input
                required
                type="time"
                value={form.heure}
                onChange={(e) => setForm({ ...form, heure: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          {form.categorie !== "Annonce" && (
            <Field label="Capacité (places)">
              <input
                required
                type="number"
                min={1}
                value={form.capacite || ""}
                onChange={(e) => setForm({ ...form, capacite: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
          )}
          <Field label="Description">
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={`${inputClass} resize-none`}
            />
          </Field>
          <PrimaryButton type="submit" className="mt-1">
            Publier
          </PrimaryButton>
        </form>
      </ModalDialog>
    </DcouShell>
  )
}
